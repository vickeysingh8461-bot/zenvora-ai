"""Task management: the delegation pipeline Founder -> agent -> approval -> completed."""

import logging

from fastapi import APIRouter, HTTPException, Query

from lib.agent_runner import execute_task
from lib.auth import get_settings
from lib.clock import utcnow
from lib.db import db
from lib.llm import friendly_error
from lib.store import bump_agent, find_agent, log_activity
from models.schemas import Task, TaskCreate, TaskUpdate

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/tasks", tags=["tasks"])


@router.get("", response_model=list[Task])
async def list_tasks(
    status: str | None = Query(default=None),
    agent_id: str | None = Query(default=None),
    limit: int = Query(default=200, le=500),
):
    query: dict = {}
    if status:
        query["status"] = status
    if agent_id:
        query["agent_id"] = agent_id
    docs = await db.tasks.find(query).sort("created_at", -1).to_list(limit)
    return [Task(**doc) for doc in docs]


@router.post("", response_model=Task, status_code=201)
async def create_task(payload: TaskCreate):
    agent = await find_agent(payload.agent_id, payload.department)
    if not agent:
        raise HTTPException(status_code=400, detail="No AI agent matched this task — pick an agent or department")

    requires_approval = payload.budget_inr > 0
    task = Task(
        title=payload.title,
        description=payload.description,
        agent_id=agent["id"],
        agent_name=agent["name"],
        department=agent["department"],
        priority=payload.priority,
        status="pending",
        source="founder",
        budget_inr=payload.budget_inr,
        requires_approval=requires_approval,
        approval_status="pending" if requires_approval else "not_required",
    )
    await db.tasks.insert_one(task.model_dump())
    await bump_agent(agent["id"], current_task=task.title)
    await log_activity(
        "Founder",
        f"Task delegated to {agent['name']}",
        task.title,
        "warning" if requires_approval else "info",
    )
    return task


@router.patch("/{task_id}", response_model=Task)
async def update_task(task_id: str, payload: TaskUpdate):
    doc = await db.tasks.find_one({"id": task_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Task not found")

    changes = payload.model_dump(exclude_unset=True)
    changes = {k: v for k, v in changes.items() if v is not None}

    # Re-pointing a task moves it (and its live-task marker) to a different agent.
    if "agent_id" in changes and changes["agent_id"] != doc.get("agent_id"):
        agent = await find_agent(changes["agent_id"])
        if not agent:
            raise HTTPException(status_code=400, detail="Agent not found")
        changes.update({"agent_name": agent["name"], "department": agent["department"]})
        await bump_agent(agent["id"], current_task=changes.get("title") or doc["title"])

    if "status" in changes and changes["status"] in {"approved", "completed"}:
        if doc.get("requires_approval") and doc.get("approval_status") != "approved":
            raise HTTPException(status_code=409, detail="Founder approval is required before this task can close")
        if changes["status"] == "completed" and doc.get("status") != "completed":
            await bump_agent(doc.get("agent_id"), completed=True, current_task="")
        else:
            await bump_agent(doc.get("agent_id"), current_task="")

    if "approval_status" in changes and changes["approval_status"] in {"approved", "rejected"}:
        await db.transactions.update_one(
            {"task_id": task_id}, {"$set": {"approval_status": changes["approval_status"]}}
        )

    changes["updated_at"] = utcnow()
    await db.tasks.update_one({"id": task_id}, {"$set": changes})
    await log_activity(
        "Founder",
        f"Task {changes.get('status', 'updated')}: {doc['title']}",
        f"Assigned to {changes.get('agent_name', doc.get('agent_name', ''))}",
        "success" if changes.get("status") in {"completed", "approved"} else "info",
    )
    doc.update(changes)
    return Task(**doc)


@router.post("/{task_id}/run", response_model=Task)
async def run_task(task_id: str):
    """Make the owning AI employee actually do the work and deliver an output."""
    doc = await db.tasks.find_one({"id": task_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Task not found")
    if doc.get("status") == "completed":
        raise HTTPException(status_code=409, detail="This task is already completed")

    settings = await get_settings()
    try:
        return await execute_task(doc, settings)
    except Exception as exc:
        logger.error("task run failed: %s", exc)
        raise HTTPException(status_code=502, detail=friendly_error(exc))


@router.delete("/{task_id}", status_code=204)
async def delete_task(task_id: str):
    doc = await db.tasks.find_one({"id": task_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Task not found")
    await db.tasks.delete_one({"id": task_id})
    await log_activity("Founder", "Task removed", doc["title"], "error")
