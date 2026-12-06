import re
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.clay_service import ClayService
from backend.company_discovery import discover_companies, discover_company
from backend.email_verification import verify_discovered_email
from backend.hunter_service import HunterService
from backend.models import Company, EmailAddress, EnrichmentJob, Founder, Lead, VerificationResult
from backend.provider_utils import ProviderError


def _email_row(raw: dict, source: str) -> tuple[str | None, str | None, int | None, str, str | None]:
    email = raw.get("value") or raw.get("email")
    if not email or not isinstance(email, str):
        return None, None, None, "", None
    provenance = str(raw.get("provenance") or raw.get("type") or "").lower() or None
    confidence = raw.get("confidence", raw.get("confidence_score", raw.get("score")))
    confidence = max(0, min(100, int(confidence))) if isinstance(confidence, (int, float)) else None
    name = raw.get("full_name") or " ".join(
        part for part in (raw.get("first_name"), raw.get("last_name")) if part
    )
    return email.strip().lower(), name.strip(), confidence, provenance or "", source


async def _store_contact(
    session: AsyncSession,
    company: Company,
    raw: dict,
    source: str,
    hunter: HunterService,
    founder_names: set[str],
) -> None:
    email, name, confidence, provenance, email_source = _email_row(raw, source)
    if not email or not name:
        return
    error_to_raise: ProviderError | None = None
    if hunter.settings.mock_mode:
        verification_status, verification = "mocked", {"status": "mocked"}
    else:
        try:
            verification_status, verification = await verify_discovered_email(email, hunter, session)
        except ProviderError as exc:
            if exc.status_code == 451:
                return
            verification_status, verification = "unverified", {"error": str(exc)}
            error_to_raise = exc
    title = raw.get("position") or raw.get("title") or raw.get("designation")
    founder = await session.scalar(select(Founder).where(
        Founder.company_id == company.id, Founder.name == name, Founder.title == title
    ))
    founder_title = bool(re.search(r"\b(founder|co[- ]founder)\b", str(title or ""), re.I))
    is_founder = founder_title or name.casefold() in founder_names
    if is_founder and not founder:
        founder = Founder(company_id=company.id, name=name, title=title, source=source)
        session.add(founder)
        await session.flush()
    lead = await session.scalar(select(Lead).where(
        Lead.company_id == company.id,
        Lead.full_name == name,
        Lead.designation == title,
    ))
    if not lead:
        lead = Lead(
            company_id=company.id,
            founder_id=founder.id if founder else None,
            full_name=name,
            designation=title,
            source=source,
        )
        session.add(lead)
        await session.flush()
    email_record = await session.scalar(select(EmailAddress).where(
        EmailAddress.lead_id == lead.id, EmailAddress.email == email
    ))
    if not email_record:
        email_record = EmailAddress(
            lead_id=lead.id,
            email=email,
            source=email_source or source,
            provenance=provenance or None,
            confidence_score=confidence,
            verification_status="unverified",
            source_data=raw,
        )
        session.add(email_record)
        await session.flush()
    email_record.verification_status = verification_status
    email_record.updated_at = datetime.now(timezone.utc)
    session.add(VerificationResult(
        email_address_id=email_record.id,
        status=verification_status,
        result=verification,
    ))
    if error_to_raise:
        raise error_to_raise


async def enrich_company(
    raw_input: dict,
    clay_result: dict,
    hunter: HunterService,
    session: AsyncSession,
) -> None:
    clay_domain = None
    if not raw_input.get("name") and clay_result.get("company_name"):
        raw_input["name"] = clay_result["company_name"]
    if not raw_input.get("domain"):
        clay_domain = clay_result.get("company_domain") or clay_result.get("domain")
        raw_input["domain"] = clay_domain
    if not raw_input.get("website") and clay_result.get("website"):
        raw_input["website"] = clay_result["website"]

    company_data = await discover_company(raw_input, hunter, session)
    if clay_domain:
        company_data["source"] = "clay"
    company_data["source"] = raw_input.get("_discovery_source") or company_data["source"]
    company = await session.scalar(select(Company).where(Company.domain == company_data["domain"]))
    if not company:
        company = Company(**company_data)
        session.add(company)
        await session.flush()
    else:
        for field in ("name", "website", "industry", "country"):
            if company_data.get(field):
                setattr(company, field, company_data[field])

    founder_names: set[str] = set()
    founders_to_persist: dict[str, tuple[str, str, str]] = {}
    founders = clay_result.get("founders", [])
    if not isinstance(founders, list):
        founders = []
    for person in founders:
        if isinstance(person, dict) and person.get("name"):
            name = str(person["name"]).strip()
            title = str(person.get("title") or person.get("designation") or "Founder").strip()
            founder_names.add(name.casefold())
            founders_to_persist[name.casefold()] = (name, title, "clay")
    founder_names_to_find: dict[str, tuple[str, str]] = {}
    founder_name = clay_result.get("founder_name") or raw_input.get("founder_name")
    if founder_name:
        name = str(founder_name).strip()
        title = str(clay_result.get("founder_title") or "Founder").strip()
        founder_names_to_find[name.casefold()] = (name, title)
        founder_names.add(name.casefold())
        source = "clay" if clay_result.get("founder_name") else "user_input"
        founders_to_persist.setdefault(name.casefold(), (name, title, source))
    for person in founders:
        if isinstance(person, dict) and person.get("name"):
            name = str(person["name"]).strip()
            title = str(person.get("title") or person.get("designation") or "Founder").strip()
            founder_names_to_find[name.casefold()] = (name, title)
    for name, title, source in founders_to_persist.values():
        founder = await session.scalar(select(Founder).where(
            Founder.company_id == company.id, Founder.name == name, Founder.title == title
        ))
        if not founder:
            founder = Founder(company_id=company.id, name=name, title=title, source=source)
            session.add(founder)
            await session.flush()
        lead = await session.scalar(select(Lead).where(
            Lead.company_id == company.id,
            Lead.full_name == name,
            Lead.designation == title,
        ))
        if not lead:
            session.add(Lead(
                company_id=company.id,
                founder_id=founder.id,
                full_name=name,
                designation=title,
                source=source,
            ))
    await session.flush()

    search = await hunter.domain_search(company_data["domain"], company_data["name"], session)
    email_data = search.get("data", {})
    for contact in email_data.get("emails", []):
        if isinstance(contact, dict):
            await _store_contact(session, company, contact, "hunter", hunter, founder_names)

    for full_name, title in founder_names_to_find.values():
        try:
            finder = await hunter.find_email(full_name, company_data["domain"], session)
        except ProviderError as exc:
            if exc.status_code != 404:
                raise
            finder = {"data": {}}
        person = finder.get("data", {})
        if person.get("email"):
            person = {
                **person,
                "full_name": person.get("full_name") or full_name,
                "position": person.get("position") or title,
                "provenance": person.get("provenance") or "found",
            }
            await _store_contact(session, company, person, "hunter_email_finder", hunter, founder_names)
    clay_emails = clay_result.get("emails", [])
    if not isinstance(clay_emails, list):
        clay_emails = []
    clay_emails.extend(
        person for person in founders
        if isinstance(person, dict) and person.get("email")
    )
    if clay_result.get("email"):
        clay_emails.append({
            "email": clay_result["email"],
            "full_name": clay_result.get("founder_name") or raw_input.get("founder_name"),
            "position": clay_result.get("founder_title") or "Founder",
            "confidence": clay_result.get("confidence_score"),
        })
    for person in clay_emails:
        if isinstance(person, str):
            person = {
                "email": person,
                "full_name": founder_name,
                "position": clay_result.get("founder_title") or "Founder",
            }
        if isinstance(person, dict) and person.get("email"):
            await _store_contact(session, company, person, "clay", hunter, founder_names)


async def run_enrichment_job(job_id: str, session_factory, hunter: HunterService, clay: ClayService) -> None:
    async with session_factory() as session:
        job = await session.get(EnrichmentJob, job_id)
        if not job or job.status not in {"queued", "running"}:
            return
        job.status = "running"
        job.started_at = job.started_at or datetime.now(timezone.utc)
        await session.commit()
        try:
            inputs = job.inputs

            async def record_clay_run(run_id: str) -> None:
                job.clay_run_id = run_id
                await session.commit()

            founder_only = [
                (index, item)
                for index, item in enumerate(inputs)
                if item.get("founder_name")
                and not any(item.get(field) for field in ("name", "domain", "website"))
            ]
            preliminary_results: dict[int, dict] = {}
            if founder_only:
                try:
                    clay_results = await clay.enrich_batch(
                        [dict(item) for _, item in founder_only],
                        use_webhook=False,
                    )
                    for local_index, (input_index, _) in enumerate(founder_only):
                        result = clay_results.get(str(local_index), {})
                        if result.get("_error"):
                            job.error = (job.error or "") + (
                                f"Clay founder search {input_index + 1}: {result['_error']}\n"
                            )
                            result = {key: value for key, value in result.items() if key != "_error"}
                        preliminary_results[input_index] = result
                except ProviderError as exc:
                    job.error = (job.error or "") + f"Clay founder search failed: {exc}\n"

            candidates: list[tuple[int, dict, dict]] = []
            truncated = False
            for index, item in enumerate(inputs):
                initial_result = preliminary_results.get(index, {})
                try:
                    companies = await discover_companies(item, initial_result, hunter, session)
                except (ProviderError, ValueError) as exc:
                    job.error = (job.error or "") + f"{item.get('name') or item.get('founder_name') or 'Search'}: {exc}\n"
                    continue
                for discovered in companies:
                    if len(candidates) >= 100:
                        truncated = True
                        break
                    candidate = {
                        key: discovered.get(key)
                        for key in ("name", "domain", "website", "industry", "country")
                    }
                    candidate["founder_name"] = (
                        initial_result.get("founder_name") or item.get("founder_name")
                    )
                    candidate["_discovery_source"] = discovered.get("source")
                    candidates.append((index, candidate, initial_result))
                if truncated:
                    break

            if truncated:
                job.error = (job.error or "") + "Company discovery results were capped at 100 companies.\n"
            job.total = len(candidates)
            await session.commit()

            clay_results: dict[str, dict] = {}
            if candidates:
                clay_inputs = [
                    {key: value for key, value in candidate.items() if not key.startswith("_")}
                    for _, candidate, _ in candidates
                ]
                try:
                    clay_results = await clay.enrich_batch(clay_inputs, record_clay_run)
                except ProviderError as exc:
                    job.error = (job.error or "") + f"Clay enrichment failed: {exc}\n"
                job.clay_run_id = getattr(clay, "last_run_id", None) or job.clay_run_id
                await session.commit()

            candidate_counts: dict[int, int] = {}
            for input_index, _, _ in candidates:
                candidate_counts[input_index] = candidate_counts.get(input_index, 0) + 1
            for index, (input_index, candidate, initial_result) in enumerate(candidates):
                clay_result = {}
                if candidate_counts[input_index] == 1:
                    clay_result.update(initial_result)
                result = clay_results.get(str(index), {})
                if result.get("_error"):
                    job.error = (job.error or "") + (
                        f"Clay record {index + 1}: {result['_error']}\n"
                    )
                    result = {key: value for key, value in result.items() if key != "_error"}
                clay_result.update(result)
                try:
                    await enrich_company(candidate, clay_result, hunter, session)
                except ProviderError as exc:
                    job.error = (job.error or "") + f"{candidate.get('name') or candidate.get('domain')}: {exc}\n"
                job.processed = index + 1
                await session.commit()
            job.status = "completed_with_errors" if job.error else "completed"
        except Exception as exc:
            await session.rollback()
            job = await session.get(EnrichmentJob, job_id)
            if not job:
                raise
            job.status = "failed"
            job.error = str(exc)[:2000]
        finally:
            if job:
                job.finished_at = datetime.now(timezone.utc)
                await session.commit()
