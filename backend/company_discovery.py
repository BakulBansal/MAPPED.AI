import re
from urllib.parse import urlparse

from sqlalchemy.ext.asyncio import AsyncSession

from backend.hunter_service import HunterService
from backend.provider_utils import ProviderError


def normalize_domain(value: str | None) -> str | None:
    if not value:
        return None
    candidate = value.strip()
    if not candidate:
        return None
    parsed = urlparse(candidate if "://" in candidate else f"//{candidate}")
    domain = (parsed.hostname or "").lower().rstrip(".")
    if domain.startswith("www."):
        domain = domain[4:]
    if not domain or "." not in domain or re.search(r"[^a-z0-9.-]", domain):
        raise ValueError("Enter a valid company domain or website")
    return domain


async def discover_company(company: dict, hunter: HunterService, session: AsyncSession) -> dict:
    domain = normalize_domain(company.get("domain") or company.get("website"))
    name = (company.get("name") or "").strip()
    source = "user_input" if domain else "hunter_discover"
    if not domain and name:
        payload = await hunter.discover(name, company.get("industry"), company.get("country"), session)
        companies = payload.get("data", [])
        if companies:
            result = companies[0]
            domain = normalize_domain(result.get("domain"))
            name = result.get("organization") or name
    if not domain:
        raise ProviderError("discovery", "Could not identify a company domain from the supplied information")
    if not name:
        name = domain.split(".")[0].replace("-", " ").title()
    return {
        "name": name,
        "domain": domain,
        "website": company.get("website") or f"https://{domain}",
        "industry": company.get("industry"),
        "country": company.get("country"),
        "source": source,
    }


async def discover_companies(
    company: dict,
    clay_result: dict,
    hunter: HunterService,
    session: AsyncSession,
) -> list[dict]:
    enriched_input = dict(company)
    if not enriched_input.get("name"):
        enriched_input["name"] = clay_result.get("company_name")
    if not enriched_input.get("domain"):
        enriched_input["domain"] = clay_result.get("company_domain") or clay_result.get("domain")
    if not enriched_input.get("website"):
        enriched_input["website"] = clay_result.get("website")

    domain = normalize_domain(enriched_input.get("domain") or enriched_input.get("website"))
    if domain or enriched_input.get("name"):
        result = await discover_company(enriched_input, hunter, session)
        if not company.get("domain") and not company.get("website") and (
            clay_result.get("company_domain") or clay_result.get("domain")
        ):
            result["source"] = "clay"
        return [result]

    if not (company.get("industry") or company.get("country")):
        raise ProviderError("discovery", "Could not identify a company from the supplied information")
    payload = await hunter.discover(None, company.get("industry"), company.get("country"), session)
    matches = payload.get("data", [])
    results = []
    for match in matches:
        match_domain = normalize_domain(match.get("domain"))
        if not match_domain:
            continue
        name = match.get("organization") or match_domain.split(".")[0].replace("-", " ").title()
        results.append({
            "name": name,
            "domain": match_domain,
            "website": f"https://{match_domain}",
            "industry": company.get("industry"),
            "country": company.get("country"),
            "source": "hunter_discover",
        })
    if not results:
        raise ProviderError("discovery", "Hunter did not find companies for the selected filters")
    return results
