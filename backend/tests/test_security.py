from uuid import uuid4

import pytest
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials

from app.security import create_access_token, get_optional_user, hash_password, verify_password


def test_staff_password_hash_verifies_without_storing_plaintext():
    stored_hash = hash_password("a-long-test-password")
    assert stored_hash != "a-long-test-password"
    assert verify_password("a-long-test-password", stored_hash)
    assert not verify_password("incorrect-password", stored_hash)


def test_anonymous_access_token_round_trips(monkeypatch):
    monkeypatch.setenv("JWT_SECRET", "test-secret-with-more-than-thirty-two-characters")
    identity = uuid4()
    token = create_access_token(identity, "citizen", is_anonymous=True)
    claims = get_optional_user(HTTPAuthorizationCredentials(scheme="Bearer", credentials=token))
    assert claims["sub"] == str(identity)
    assert claims["is_anonymous"] is True


def test_invalid_access_token_is_rejected(monkeypatch):
    monkeypatch.setenv("JWT_SECRET", "test-secret-with-more-than-thirty-two-characters")
    with pytest.raises(HTTPException) as error:
        get_optional_user(HTTPAuthorizationCredentials(scheme="Bearer", credentials="invalid"))
    assert error.value.status_code == 401
