"""Projects & products: client deliverables and the ZENVORA SaaS product pipeline."""

from fastapi import APIRouter, HTTPException, Query

from lib.db import db
from lib.store import log_activity
from models.schemas import Project, ProjectCreate, ProjectUpdate

router = APIRouter(prefix="/projects", tags=["projects"])


@router.get("", response_model=list[Project])
async def list_projects(
    status: str | None = Query(default=None),
    kind: str | None = Query(default=None),
):
    query: dict = {}
    if status:
        query["status"] = status
    if kind:
        query["kind"] = kind
    docs = await db.projects.find(query).sort("created_at", -1).to_list(200)
    return [Project(**doc) for doc in docs]


@router.post("", response_model=Project, status_code=201)
async def create_project(payload: ProjectCreate):
    project = Project(**payload.model_dump())
    await db.projects.insert_one(project.model_dump())
    await log_activity("AI CEO", "Project initiated", f"{project.name} for {project.client_name or 'internal'}", "success")
    return project


@router.patch("/{project_id}", response_model=Project)
async def update_project(project_id: str, payload: ProjectUpdate):
    doc = await db.projects.find_one({"id": project_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Project not found")
    changes = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
    if changes:
        if changes.get("progress") is not None:
            changes["progress"] = max(0, min(100, int(changes["progress"])))
        await db.projects.update_one({"id": project_id}, {"$set": changes})
        await log_activity("Founder", f"Project updated: {doc['name']}", ", ".join(f"{k}={v}" for k, v in changes.items()))
    doc.update(changes)
    return Project(**doc)


@router.delete("/{project_id}", status_code=204)
async def delete_project(project_id: str):
    doc = await db.projects.find_one({"id": project_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Project not found")
    await db.projects.delete_one({"id": project_id})
    await log_activity("Founder", "Project removed", doc["name"], "error")
