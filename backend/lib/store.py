"""Small shared DB helpers used by several routers."""

from typing import Any

from lib.db import db
from models.schemas import ActivityLog


async def log_activity(actor: str, action: str, detail: str = "", kind: str = "info") -> ActivityLog:
    entry = ActivityLog(actor=actor, action=action, detail=detail, kind=kind)
    await db.activity_log.insert_one(entry.model_dump())
    return entry


async def find_agent(agent_id: str | None = None, department: str | None = None) -> dict[str, Any] | None:
    """Resolve the agent a task is delegated to — explicit id wins, department is the fallback."""
    if agent_id:
        doc = await db.agents.find_one({"id": agent_id})
        if doc:
            return doc
    if department:
        return await db.agents.find_one({"department": department})
    return None


def score_for(tasks_completed: int) -> float:
    """One deterministic performance formula, so seeded and live numbers never disagree."""
    return round(min(99.0, 62.0 + tasks_completed * 2.4), 1)


async def bump_agent(
    agent_id: str | None,
    *,
    completed: bool = False,
    current_task: str | None = None,
) -> None:
    if not agent_id:
        return
    update: dict[str, Any] = {}
    if completed:
        update["$inc"] = {"tasks_completed": 1}
    set_fields: dict[str, Any] = {}
    if current_task is not None:
        set_fields["current_task"] = current_task or None
        set_fields["status"] = "Working" if current_task else "Active"
    if set_fields:
        update["$set"] = set_fields
    if update:
        await db.agents.update_one({"id": agent_id}, update)
    if completed:
        doc = await db.agents.find_one({"id": agent_id}, {"tasks_completed": 1})
        if doc:
            await db.agents.update_one(
                {"id": agent_id},
                {"$set": {"performance_score": score_for(doc.get("tasks_completed", 0))}},
            )
