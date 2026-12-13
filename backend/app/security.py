import os
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID, uuid4

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash

password_hash = PasswordHash.recommended()
bearer = HTTPBearer(auto_error=False)


def _secret() -> str:
    secret = os.getenv("JWT_SECRET")
    if not secret:
        raise RuntimeError("JWT_SECRET is required to start the Python backend.")
    return secret


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        return password_hash.verify(password, stored_hash)
    except (ValueError, TypeError):
        return False


def create_access_token(
    user_id: UUID,
    role: str,
    *,
    email: str | None = None,
    shelter_id: UUID | None = None,
    is_anonymous: bool = False,
) -> str:
    now = datetime.now(timezone.utc)
    claims: dict[str, Any] = {
        "sub": str(user_id),
        "role": role,
        "is_anonymous": is_anonymous,
        "iat": now,
        "exp": now + timedelta(days=30 if is_anonymous else 1),
    }
    if email:
        claims["email"] = email
    if shelter_id:
        claims["shelter_id"] = str(shelter_id)
    return jwt.encode(claims, _secret(), algorithm="HS256")


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> dict[str, Any] | None:
    if credentials is None:
        return None
    try:
        claims = jwt.decode(credentials.credentials, _secret(), algorithms=["HS256"])
        claims["sub"] = str(UUID(claims["sub"]))
        return claims
    except (jwt.InvalidTokenError, KeyError, ValueError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired session.")


def require_user(user: dict[str, Any] | None = Depends(get_optional_user)) -> dict[str, Any]:
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sign in to continue.")
    return user


def require_role(required_role: str):
    def dependency(user: dict[str, Any] = Depends(require_user)) -> dict[str, Any]:
        if user.get("role") != required_role or user.get("is_anonymous"):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=f"{required_role} role required.")
        return user

    return dependency


def anonymous_identity() -> UUID:
    return uuid4()
