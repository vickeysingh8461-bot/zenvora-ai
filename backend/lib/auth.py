"""Founder PIN auth: a single human gate over the whole company system.

Sessions are httpOnly cookies (never tokens in JSON). The PIN itself is stored as a
PBKDF2 hash + per-install salt in the `app_settings` document.
"""

import hashlib
import os
import secrets
from datetime import timedelta
from typing import Any

from fastapi import Cookie, HTTPException, Response

from lib.clock import utcnow
from lib.db import db

COOKIE_NAME = "zenvora_session"
SESSION_DAYS = 14
SETTINGS_ID = "company"
ROLE = "founder"

DEFAULT_PIN = os.environ.get("FOUNDER_PIN", "1234")
COMPANY_DEFAULTS: dict[str, Any] = {
    "id": SETTINGS_ID,
    "company_name": "ZENVORA AI",
    "founder_name": "Vickey Singh",
    "ceo_name": "Shipla Singh",
    "tagline": "Intelligence That Builds The Future.",
    "philosophy": "Human Vision. Artificial Intelligence. Unlimited Possibilities.",
    "llm_provider": "gemini",
    "llm_model": "gemini-3-flash-preview",
    "monthly_budget_inr": 1500.0,
}


def hash_pin(pin: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac("sha256", pin.encode(), bytes.fromhex(salt), 120_000).hex()


async def get_settings() -> dict:
    """The company singleton — created on first read so the app works on a cold DB."""
    doc = await db.app_settings.find_one({"id": SETTINGS_ID})
    if doc:
        return doc
    salt = secrets.token_hex(16)
    doc = {
        **COMPANY_DEFAULTS,
        "pin_salt": salt,
        "pin_hash": hash_pin(DEFAULT_PIN, salt),
        "created_at": utcnow(),
        "updated_at": utcnow(),
    }
    await db.app_settings.insert_one(dict(doc))
    return doc


async def verify_pin(pin: str) -> bool:
    doc = await get_settings()
    return secrets.compare_digest(hash_pin(pin, doc["pin_salt"]), doc["pin_hash"])


async def set_pin(new_pin: str) -> None:
    salt = secrets.token_hex(16)
    await db.app_settings.update_one(
        {"id": SETTINGS_ID},
        {"$set": {"pin_salt": salt, "pin_hash": hash_pin(new_pin, salt), "updated_at": utcnow()}},
    )


async def create_session() -> str:
    token = secrets.token_urlsafe(32)
    await db.sessions.insert_one(
        {"token": token, "role": ROLE, "created_at": utcnow(), "expires_at": utcnow() + timedelta(days=SESSION_DAYS)}
    )
    return token


def attach_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="lax",
        secure=False,  # works on the http dev server and the https preview ingress alike
        max_age=SESSION_DAYS * 24 * 3600,
        path="/",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(COOKIE_NAME, path="/")


async def end_session(token: str | None) -> None:
    if token:
        await db.sessions.delete_one({"token": token})


async def has_valid_session(token: str | None) -> bool:
    """Non-raising check — used by /auth/me, which must answer 200 even when signed out."""
    if not token:
        return False
    session = await db.sessions.find_one({"token": token})
    if not session:
        return False
    expires = session.get("expires_at")
    if expires is not None and expires.tzinfo is None:
        expires = expires.replace(tzinfo=utcnow().tzinfo)
    if expires is not None and expires < utcnow():
        await db.sessions.delete_one({"token": token})
        return False
    return True


async def require_founder(zenvora_session: str | None = Cookie(default=None)) -> dict:
    """Guard for every company-data route. Imported by server.py when mounting routers."""
    if not await has_valid_session(zenvora_session):
        raise HTTPException(status_code=401, detail="Not authenticated")
    return {"authenticated": True, "role": ROLE}
