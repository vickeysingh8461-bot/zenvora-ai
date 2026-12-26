"""Company settings singleton + the audit trail the Founder reviews."""

from fastapi import APIRouter, HTTPException

from lib.auth import get_settings
from lib.clock import utcnow
from lib.db import db
from lib.store import log_activity
from models.schemas import ActivityLog, CompanySettings, SettingsUpdate

router = APIRouter(prefix="/settings", tags=["settings"])

ALLOWED_PROVIDERS = {"openai", "anthropic", "gemini"}


@router.get("", response_model=CompanySettings)
async def read_settings():
    return CompanySettings(**await get_settings())


@router.patch("", response_model=CompanySettings)
async def update_settings(payload: SettingsUpdate):
    changes = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
    if "llm_provider" in changes and changes["llm_provider"] not in ALLOWED_PROVIDERS:
        raise HTTPException(status_code=400, detail="Unsupported LLM provider")
    if changes:
        changes["updated_at"] = utcnow()
        await db.app_settings.update_one({"id": "company"}, {"$set": changes})
        await log_activity(
            "Founder",
            "Company settings updated",
            ", ".join(f"{k}={v}" for k, v in changes.items() if k != "updated_at"),
            "info",
        )
    return CompanySettings(**await get_settings())


@router.get("/activity", response_model=list[ActivityLog])
async def activity_log(limit: int = 200):
    docs = await db.activity_log.find().sort("created_at", -1).to_list(min(limit, 500))
    return [ActivityLog(**doc) for doc in docs]
