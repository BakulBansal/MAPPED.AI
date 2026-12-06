import asyncio
import json
import logging
import time
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import and_, delete, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.clay_service import ClayService
from backend.config import get_settings
from backend.database import SessionFactory, close_database, get_session, initialize_database
from backend.email_enrichment import run_enrichment_job
from backend.hunter_service import HunterService
from backend.models import Company, EmailAddress, EnrichmentJob, Founder, Lead, ProviderCache, VerificationResult
from backend.schemas import EnrichmentRequest
from backend.security import require_api_token, require_same_origin, verify_clay_signature

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("outreachiq")
settings = get_settings()
hunter = HunterService()
clay = ClayService()
worker_task: asyncio.Task | None = None


async def job_worker() -> None:
    last_cache_cleanup = 0.0
    while True:
        async with SessionFactory() as session:
            if time.monotonic() - last_cache_cleanup >= 3600:
                await session.execute(
                    delete(ProviderCache).where(
                        ProviderCache.expires_at <= datetime.now(timezone.utc)
                    )
                )
                await session.commit()
                last_cache_cleanup = time.monotonic()
            stale_before = datetime.now(timezone.utc) - timedelta(minutes=15)
            job = await session.scalar(
                select(EnrichmentJob)
                .where(or_(
                    EnrichmentJob.status == "queued",
                    and_(
                        EnrichmentJob.status == "running",
                        EnrichmentJob.updated_at < stale_before,
                    ),
                ))
                .order_by(EnrichmentJob.created_at)
                .with_for_update(skip_locked=True)
                .limit(1)
            )
            if job:
                job_id = job.id
                job.status = "running"
                job.started_at = datetime.now(timezone.utc)
                await session.commit()
                try:
                    await run_enrichment_job(job_id, SessionFactory, hunter, clay)
                except Exception:
                    logger.exception("Enrichment job failed: %s", job_id)
            else:
                await asyncio.sleep(1)


@asynccontextmanager
async def lifespan(_: FastAPI):
    global worker_task
    await initialize_database()
    worker_task = asyncio.create_task(job_worker())
    yield
    worker_task.cancel()
    try:
        await worker_task
    except asyncio.CancelledError:
        pass
    await hunter.close()
    await clay.close()
    await close_database()


app = FastAPI(title="OutreachIQ enrichment API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)

Authorized = Annotated[None, Depends(require_api_token)]
SessionDep = Annotated[AsyncSession, Depends(get_session)]


@app.get("/health")
async def health():
    return {"status": "ok", "mode": "mock" if settings.mock_mode else "live"}


@app.post("/api/jobs", status_code=202, dependencies=[Depends(require_same_origin)])
async def create_job(
    body: EnrichmentRequest,
    _: Authorized,
    session: SessionDep,
):
    inputs = [item.model_dump(mode="json") for item in body.companies]
    job = EnrichmentJob(inputs=inputs, total=len(inputs))
    session.add(job)
    await session.commit()
    return {"job_id": job.id, "status": job.status, "total": job.total}


@app.get("/api/jobs/{job_id}", dependencies=[Depends(require_same_origin)])
async def get_job(job_id: str, _: Authorized, session: SessionDep):
    job = await session.get(EnrichmentJob, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Enrichment job not found")
    return {
        "job_id": job.id,
        "status": job.status,
        "total": job.total,
        "processed": job.processed,
        "error": job.error,
        "created_at": job.created_at,
        "finished_at": job.finished_at,
    }


@app.get("/api/leads", dependencies=[Depends(require_same_origin)])
async def list_leads(
    _: Authorized,
    session: SessionDep,
    q: str = Query(default="", max_length=200),
    verification_status: str | None = Query(default=None, max_length=32),
    limit: int = Query(default=500, ge=1, le=1000),
):
    query = (
        select(Lead, Company, EmailAddress, Founder)
        .join(Company, Lead.company_id == Company.id)
        .outerjoin(EmailAddress, EmailAddress.lead_id == Lead.id)
        .outerjoin(Founder, Lead.founder_id == Founder.id)
    )
    if q.strip():
        term = f"%{q.strip()}%"
        query = query.where(or_(
            Lead.full_name.ilike(term),
            Lead.designation.ilike(term),
            Company.name.ilike(term),
            Company.domain.ilike(term),
            EmailAddress.email.ilike(term),
        ))
    if verification_status:
        query = query.where(EmailAddress.verification_status == verification_status)
    rows = (await session.execute(query.order_by(Lead.discovered_at.desc()).limit(limit))).all()
    return [{
        "id": lead.id,
        "company": company.name,
        "domain": company.domain,
        "website": company.website,
        "industry": company.industry,
        "country": company.country,
        "name": lead.full_name,
        "title": lead.designation,
        "lead_source": lead.source,
        "founder": founder is not None,
        "email": email.email if email else None,
        "email_source": email.source if email else None,
        "provenance": email.provenance if email else None,
        "confidence_score": email.confidence_score if email else None,
        "verification_status": email.verification_status if email else "not_found",
        "discovered_at": email.discovered_at if email else lead.discovered_at,
    } for lead, company, email, founder in rows]


@app.post("/api/webhooks/clay", status_code=204)
async def clay_webhook(request: Request, session: SessionDep):
    raw_body = await request.body()
    signature = request.headers.get("x-clay-signature", "")
    if not verify_clay_signature(raw_body, signature):
        raise HTTPException(status_code=401, detail="Invalid Clay webhook signature")
    try:
        payload = json.loads(raw_body)
        event_data = payload.get("data", {})
        run_id = event_data.get("routine_run_id") if isinstance(event_data, dict) else None
    except (ValueError, KeyError, TypeError) as exc:
        raise HTTPException(status_code=400, detail="Invalid Clay webhook payload") from exc
    if not run_id:
        return
    job = await session.scalar(select(EnrichmentJob).where(EnrichmentJob.clay_run_id == run_id))
    if job:
        job.clay_callback_payload = payload
        await session.commit()


@app.get("/api/config", dependencies=[Depends(require_same_origin)])
async def public_config(_: Authorized):
    return {
        "mock_mode": settings.mock_mode,
        "hunter_configured": bool(settings.hunter_api_key),
        "clay_configured": bool(settings.clay_api_key) and bool(settings.clay_routine_id),
    }
