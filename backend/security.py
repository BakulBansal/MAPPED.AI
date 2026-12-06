import hmac
import secrets
from typing import Annotated

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from backend.config import get_settings

bearer = HTTPBearer(auto_error=False)


async def require_api_token(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> None:
    expected = get_settings().app_api_token.get_secret_value()
    supplied = credentials.credentials if credentials else ""
    if not secrets.compare_digest(supplied, expected):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid workspace token")


def verify_clay_signature(body: bytes, signature: str) -> bool:
    secret = get_settings().clay_webhook_signing_secret
    if not secret:
        return False
    expected = "sha256=" + hmac.new(
        secret.get_secret_value().encode(), body, digestmod="sha256"
    ).hexdigest()
    return hmac.compare_digest(signature, expected)


async def require_same_origin(request: Request) -> None:
    origin = request.headers.get("origin")
    allowed = get_settings().frontend_origin.rstrip("/")
    if origin and origin.rstrip("/") != allowed:
        raise HTTPException(status_code=403, detail="Origin is not allowed")
