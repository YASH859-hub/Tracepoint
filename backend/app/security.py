from collections import defaultdict
from datetime import datetime, timedelta, timezone
import time
import uuid
from typing import Any

import bcrypt
import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import get_db
from app.models import AnalystModel, AuditLogModel

bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except ValueError:
        return False


def create_access_token(username: str, role: str, display_name: str) -> str:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    expire = now + timedelta(minutes=settings.access_token_expire_minutes)
    payload = {
        "sub": username,
        "role": role,
        "name": display_name,
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> dict[str, Any]:
    settings = get_settings()
    try:
        return jwt.decode(
            token,
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm],
        )
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc


async def get_current_analyst(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> AnalystModel:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    payload = decode_access_token(credentials.credentials)
    username = payload.get("sub")
    if not isinstance(username, str) or not username:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token subject.",
        )

    result = await db.execute(
        select(AnalystModel).where(
            AnalystModel.username == username,
            AnalystModel.is_active.is_(True),
        )
    )
    analyst = result.scalar_one_or_none()
    if analyst is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Analyst account not found or inactive.",
        )
    return analyst


def require_roles(*allowed_roles: str):
    async def _guard(analyst: AnalystModel = Depends(get_current_analyst)) -> AnalystModel:
        if analyst.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient role permissions for this action.",
            )
        return analyst

    return _guard


async def record_audit_log(
    db: AsyncSession,
    *,
    analyst_username: str,
    analyst_role: str,
    action: str,
    target_type: str,
    target_id: str,
    details: dict[str, Any] | None = None,
    ip_address: str | None = None,
) -> None:
    entry = AuditLogModel(
        id=f"AUD-{uuid.uuid4().hex[:12].upper()}",
        timestamp=datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        analyst_username=analyst_username,
        analyst_role=analyst_role,
        action=action,
        target_type=target_type,
        target_id=target_id,
        details=details or {},
        ip_address=ip_address,
    )
    db.add(entry)


def sanitize_untrusted_text(value: str, max_length: int = 2000) -> str:
    """Strip ASCII control chars except newline/tab and bound length for untrusted log text."""
    cleaned = "".join(ch for ch in value if ch in ("\n", "\t") or ord(ch) >= 32)
    return cleaned[:max_length]


class InMemoryRateLimiter:
    """Simple sliding-window per-client rate limiter for local defense-in-depth."""

    def __init__(self, max_requests: int = 120, window_seconds: int = 60) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[str, list[float]] = defaultdict(list)

    def check(self, key: str) -> None:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        bucket = [t for t in self._hits[key] if t > cutoff]
        if len(bucket) >= self.max_requests:
            self._hits[key] = bucket
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Rate limit exceeded. Retry shortly.",
            )
        bucket.append(now)
        self._hits[key] = bucket

    def reset(self) -> None:
        self._hits.clear()


rate_limiter = InMemoryRateLimiter(
    max_requests=get_settings().rate_limit_max_requests,
    window_seconds=get_settings().rate_limit_window_seconds,
)


async def enforce_rate_limit(request: Request) -> None:
    client_ip = request.client.host if request.client else "unknown"
    rate_limiter.check(client_ip)
