import asyncio
from collections.abc import Awaitable, Callable
from typing import Any

import httpx

from backend.config import get_settings
from backend.provider_utils import ProviderError, RequestPacer, request_with_retries


class ClayService:
    base_url = "https://api.clay.com/public/v0"

    def __init__(self):
        self.settings = get_settings()
        self.pacer = RequestPacer(self.settings.clay_request_interval_seconds)
        self._client = httpx.AsyncClient(timeout=httpx.Timeout(30.0, connect=5.0))
        self.last_run_id: str | None = None

    async def close(self) -> None:
        await self._client.aclose()

    async def enrich_batch(
        self,
        inputs: list[dict[str, Any]],
        on_run_started: Callable[[str], Awaitable[None]] | None = None,
        use_webhook: bool = True,
    ) -> dict[str, dict]:
        self.last_run_id = None
        if self.settings.mock_mode:
            return {
                str(index): {
                    "company_name": item.get("name") or ("Mock Company" if item.get("founder_name") else None),
                    "founder_name": item.get("founder_name"),
                    "founder_title": "Founder" if item.get("founder_name") else None,
                    "company_domain": item.get("domain") or (
                        "mock-company.example.invalid" if item.get("founder_name") else None
                    ),
                    "emails": [],
                    "mocked": True,
                }
                for index, item in enumerate(inputs)
            }
        if not self.settings.clay_api_key or not self.settings.clay_routine_id:
            return {}
        if len(inputs) > 100:
            raise ProviderError("clay", "Clay routines accept at most 100 records per request")

        items = [{
            "id": str(index),
            "inputs": {
                key: value for key, value in item.items() if value is not None
            },
        } for index, item in enumerate(inputs)]
        headers = {"clay-api-key": self.settings.clay_api_key.get_secret_value()}
        request = await request_with_retries(
            "clay",
            lambda: self._client.post(
                f"{self.base_url}/routines/{self.settings.clay_routine_id}/run",
                headers=headers,
                json={
                    "items": items,
                    **({"webhook_id": self.settings.clay_webhook_id}
                       if use_webhook and self.settings.clay_webhook_id else {}),
                },
            ),
            self.pacer,
        )
        routine_run_id = request.json().get("routine_run_id")
        if not routine_run_id:
            raise ProviderError("clay", "Clay did not return a routine_run_id")
        self.last_run_id = routine_run_id
        if on_run_started:
            await on_run_started(routine_run_id)

        results: dict[str, dict] = {}
        deadline = asyncio.get_running_loop().time() + 600
        cursor: str | None = None
        while asyncio.get_running_loop().time() < deadline:
            if cursor:
                params: dict[str, str | int] = {"cursor": cursor, "limit": 100}
            else:
                params = {"limit": 100}
            response = await request_with_retries(
                "clay",
                lambda: self._client.get(
                    f"{self.base_url}/routines/run/{routine_run_id}/results",
                    headers=headers,
                    params=params,
                ),
                self.pacer,
            )
            payload = response.json()
            for result in payload.get("data", []):
                if result.get("status") == "complete" and isinstance(result.get("result"), dict):
                    results[str(result.get("id"))] = result["result"]
                elif result.get("status") == "failed":
                    error = result.get("error")
                    message = (error.get("message") if isinstance(error, dict) else None) or "Clay routine item failed"
                    results[str(result.get("id"))] = {"_error": str(message)[:500]}
            cursor = payload.get("cursor")
            if payload.get("status") == "complete":
                if not cursor:
                    for index in range(len(inputs)):
                        results.setdefault(str(index), {"_error": "Clay did not return a result for this record"})
                    return results
                continue
            await asyncio.sleep(4)
        raise ProviderError("clay", "Timed out waiting for the Clay routine to finish")
