from sqlalchemy.ext.asyncio import AsyncSession

from backend.hunter_service import HunterService


async def verify_discovered_email(email: str, hunter: HunterService, session: AsyncSession) -> tuple[str, dict]:
    response = await hunter.verify_email(email, session)
    data = response.get("data", {})
    status = str(data.get("status") or data.get("result") or response.get("status") or "unknown").lower()
    return status, data
