import asyncio
import random
import time
from collections.abc import Awaitable, Callable
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from typing import TypeVar

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.models import ProviderCache

T = TypeVar("T")


class ProviderError(Exception):
    def __init__(self, provider: str, message: str, status_code: int | None = None):
        super().__init__(message)
        self.provider = provider
        self.status_code = status_code


class RequestPacer:
    def __init__(self, interval_seconds: float):
        self.interval_seconds = max(0, interval_seconds)
        self._lock = asyncio.Lock()
        self._next_request_at = 0.0

    async def wait(self) -> None:
        async with self._lock:
            delay = self._next_request_at - time.monotonic()
            if delay > 0:
                await asyncio.sleep(delay)
            self._next_request_at = time.monotonic() + self.interval_seconds


async def request_with_retries(
    provider: str,
    send: Callable[[], Awaitable[httpx.Response]],
    pacer: RequestPacer,
    attempts: int = 4,
    accepted_statuses: frozenset[int] = frozenset(),
) -> httpx.Response:
    for attempt in range(attempts):
        await pacer.wait()
        try:
            response = await send()
        except httpx.TimeoutException as exc:
            if attempt == attempts - 1:
                raise ProviderError(provider, "Provider request timed out") from exc
            await asyncio.sleep(min(2**attempt + random.random(), 20))
            continue
        if response.status_code == 429 or response.status_code in {408, 425} or response.status_code >= 500:
            if attempt == attempts - 1:
                break
            retry_after = response.headers.get("Retry-After")
            delay = float(retry_after) if retry_after and retry_after.isdigit() else min(2**attempt, 20)
            await asyncio.sleep(delay + random.random() * 0.25)
            continue
        if response.status_code in accepted_statuses:
            return response
        if not response.is_success:
            detail = response.text[:500] or f"HTTP {response.status_code}"
            raise ProviderError(provider, detail, response.status_code)
        return response
    raise ProviderError(provider, "Provider request failed after retries", response.status_code)


def cache_key(provider: str, operation: str, params: dict) -> str:
    import json

    encoded = json.dumps(params, sort_keys=True, separators=(",", ":"), default=str).encode()
    return sha256(f"{provider}:{operation}:".encode() + encoded).hexdigest()


async def get_cached(session: AsyncSession, key: str) -> dict | None:
    result = await session.execute(select(ProviderCache).where(ProviderCache.cache_key == key))
    entry = result.scalar_one_or_none()
    if not entry:
        return None
    if entry.expires_at <= datetime.now(timezone.utc):
        await session.delete(entry)
        await session.flush()
        return None
    return entry.response


async def set_cached(
    session: AsyncSession, key: str, provider: str, response: dict, ttl_seconds: int = 3600
) -> None:
    entry = await session.get(ProviderCache, key)
    expires_at = datetime.now(timezone.utc) + timedelta(seconds=ttl_seconds)
    if entry:
        entry.response = response
        entry.expires_at = expires_at
    else:
        session.add(ProviderCache(cache_key=key, provider=provider, response=response, expires_at=expires_at))
    await session.flush()
