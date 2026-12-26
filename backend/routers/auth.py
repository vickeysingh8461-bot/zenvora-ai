"""Founder PIN gate: login, who-am-I, logout, PIN change."""

from fastapi import APIRouter, Cookie, HTTPException, Response

from lib.auth import (
    ROLE,
    attach_session_cookie,
    clear_session_cookie,
    create_session,
    end_session,
    get_settings,
    has_valid_session,
    set_pin,
    verify_pin,
)
from lib.store import log_activity
from models.schemas import AuthState, LoginRequest, PinChange

router = APIRouter(prefix="/auth", tags=["auth"])


def _state(settings: dict, authenticated: bool) -> AuthState:
    return AuthState(
        authenticated=authenticated,
        founder_name=settings.get("founder_name"),
        company_name=settings.get("company_name"),
        role=ROLE if authenticated else None,
    )


@router.post("/login", response_model=AuthState)
async def login(payload: LoginRequest, response: Response):
    if not await verify_pin(payload.pin):
        raise HTTPException(status_code=401, detail="Galat PIN — please try again")
    token = await create_session()
    attach_session_cookie(response, token)
    settings = await get_settings()
    await log_activity("Founder", "Signed in", "Founder PIN access granted", "success")
    return _state(settings, True)


@router.get("/me", response_model=AuthState)
async def me(zenvora_session: str | None = Cookie(default=None)):
    settings = await get_settings()
    return _state(settings, await has_valid_session(zenvora_session))


@router.post("/logout", response_model=AuthState)
async def logout(response: Response, zenvora_session: str | None = Cookie(default=None)):
    await end_session(zenvora_session)
    clear_session_cookie(response)
    settings = await get_settings()
    return _state(settings, False)


@router.post("/pin", response_model=AuthState)
async def change_pin(payload: PinChange, zenvora_session: str | None = Cookie(default=None)):
    if not await has_valid_session(zenvora_session):
        raise HTTPException(status_code=401, detail="Not authenticated")
    if not await verify_pin(payload.current_pin):
        raise HTTPException(status_code=400, detail="Current PIN is incorrect")
    if not (4 <= len(payload.new_pin) <= 8) or not payload.new_pin.isdigit():
        raise HTTPException(status_code=400, detail="New PIN must be 4-8 digits")
    await set_pin(payload.new_pin)
    settings = await get_settings()
    await log_activity("Founder", "PIN updated", "Founder access PIN changed", "warning")
    return _state(settings, True)
