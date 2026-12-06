import asyncio
import re
from typing import Any

import httpx
from sqlalchemy.ext.asyncio import AsyncSession

from backend.config import get_settings
from backend.provider_utils import (
    ProviderError,
    RequestPacer,
    cache_key,
    get_cached,
    request_with_retries,
    set_cached,
)


class HunterService:
    base_url = "https://api.hunter.io/v2"

    def __init__(self):
        self.settings = get_settings()
        self.pacer = RequestPacer(self.settings.hunter_request_interval_seconds)
        self._client = httpx.AsyncClient(timeout=httpx.Timeout(20.0, connect=5.0))

    async def close(self) -> None:
        await self._client.aclose()

    async def _get(
        self, path: str, params: dict[str, Any], session: AsyncSession, ttl: int = 3600
    ) -> dict:
        key = cache_key("hunter", path, params)
        if not self.settings.mock_mode:
            cached = await get_cached(session, key)
            if cached is not None:
                return cached
            api_key = self.settings.hunter_api_key
            if not api_key:
                raise ProviderError("hunter", "HUNTER_API_KEY is not configured")
            response = await request_with_retries(
                "hunter",
                lambda: self._client.get(
                    f"{self.base_url}/{path}",
                    params=params,
                    headers={"X-API-KEY": api_key.get_secret_value()},
                ),
                self.pacer,
            )
            data = response.json()
            await set_cached(session, key, "hunter", data, ttl)
            return data

        return self._mock_response(path, params)

    async def discover(self, company_name: str | None, industry: str | None, country: str | None,
                       session: AsyncSession) -> dict:
        payload: dict[str, Any] = {"limit": 100}
        if company_name:
            payload["organization"] = {"name": [company_name]}
        if industry:
            payload["industry"] = {"include": [industry]}
        if country:
            payload["headquarters_location"] = {"include": [{"country": country}]}
        key = cache_key("hunter", "discover", payload)
        if self.settings.mock_mode:
            return self._mock_response("discover", {"company": company_name})
        cached = await get_cached(session, key)
        if cached is not None:
            return cached
        api_key = self.settings.hunter_api_key
        if not api_key:
            raise ProviderError("hunter", "HUNTER_API_KEY is not configured")
        response = await request_with_retries(
            "hunter",
            lambda: self._client.post(
                f"{self.base_url}/discover",
                headers={"X-API-KEY": api_key.get_secret_value()},
                json=payload,
            ),
            self.pacer,
        )
        data = response.json()
        await set_cached(session, key, "hunter", data, 86400)
        return data

    async def domain_search(self, domain: str, company_name: str, session: AsyncSession) -> dict:
        return await self._get(
            "domain-search",
            {"domain": domain, "company": company_name, "limit": 100},
            session,
        )

    async def find_email(self, full_name: str, domain: str, session: AsyncSession) -> dict:
        return await self._get(
            "email-finder",
            {"full_name": full_name, "domain": domain},
            session,
        )

    async def verify_email(self, email: str, session: AsyncSession) -> dict:
        params = {"email": email}
        key = cache_key("hunter", "email-verifier", params)
        if not self.settings.mock_mode:
            cached = await get_cached(session, key)
            if cached is not None:
                return cached
            api_key = self.settings.hunter_api_key
            if not api_key:
                raise ProviderError("hunter", "HUNTER_API_KEY is not configured")
            for attempt in range(4):
                response = await request_with_retries(
                    "hunter",
                    lambda: self._client.get(
                        f"{self.base_url}/email-verifier",
                        params=params,
                        headers={"X-API-KEY": api_key.get_secret_value()},
                    ),
                    self.pacer,
                    accepted_statuses=frozenset({202}),
                )
                payload = response.json()
                if response.status_code != 202:
                    await set_cached(session, key, "hunter", payload, 86400)
                    return payload
                if attempt < 3:
                    await asyncio.sleep(2 * (attempt + 1))
            return payload
        return self._mock_response("email-verifier", params)

    def _mock_response(self, path: str, params: dict) -> dict:
        if path == "discover":
            name = params.get("company") or "Mock Company"
            slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
            return {"data": [{
                "domain": f"{slug or 'company'}.example.invalid",
                "organization": name,
            }]}
        if path == "domain-search":
            name = params.get("company", "Example Company")
            return {"data": {"emails": [{
                "value": "founder@example.invalid",
                "type": "personal",
                "confidence": 0,
                "first_name": name.split()[0],
                "last_name": "Founder",
                "position": "Founder",
                "sources": [],
                "verification": {"status": "unknown"},
                "provenance": "found",
            }]}}
        if path == "email-finder":
            return {"data": {
                "email": "founder@example.invalid",
                "score": 0,
                "verification": {"status": "unknown"},
                "sources": [],
            }}
        if path == "email-verifier":
            return {"data": {"status": "mocked", "result": "not_checked", "score": 0}}
        raise ProviderError("hunter", f"Unsupported mock operation: {path}")
