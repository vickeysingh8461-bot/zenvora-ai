"""The 14 AI employees: roster, detail view, status edits."""

from fastapi import APIRouter, HTTPException, Query

from lib.db import db
from lib.store import log_activity
from models.schemas import Agent, AgentUpdate

router = APIRouter(prefix="/agents", tags=["agents"])


@router.get("", response_model=list[Agent])
async def list_agents(department: str | None = Query(default=None), status: str | None = Query(default=None)):
    query: dict = {}
    if department:
        query["department"] = department
    if status:
        query["status"] = status
    docs = await db.agents.find(query).sort("key", 1).to_list(100)
    return [Agent(**doc) for doc in docs]


@router.get("/{agent_id}", response_model=Agent)
async def get_agent(agent_id: str):
    doc = await db.agents.find_one({"id": agent_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Agent not found")
    return Agent(**doc)


@router.patch("/{agent_id}", response_model=Agent)
async def update_agent(agent_id: str, payload: AgentUpdate):
    doc = await db.agents.find_one({"id": agent_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Agent not found")
    changes = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
    if changes:
        await db.agents.update_one({"id": agent_id}, {"$set": changes})
        await log_activity("Founder", f"{doc['name']} updated", ", ".join(f"{k}={v}" for k, v in changes.items()))
    doc.update(changes)
    return Agent(**doc)
