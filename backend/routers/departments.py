"""The 15 operating departments and the agents mapped to them."""

from fastapi import APIRouter, HTTPException

from lib.db import db
from models.schemas import Agent, Department

router = APIRouter(prefix="/departments", tags=["departments"])


@router.get("", response_model=list[Department])
async def list_departments():
    docs = await db.departments.find().sort("name", 1).to_list(50)
    return [Department(**doc) for doc in docs]


@router.get("/{department_id}/agents", response_model=list[Agent])
async def department_agents(department_id: str):
    dept = await db.departments.find_one({"id": department_id})
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")
    docs = await db.agents.find({"department": dept["name"]}).sort("key", 1).to_list(50)
    return [Agent(**doc) for doc in docs]
