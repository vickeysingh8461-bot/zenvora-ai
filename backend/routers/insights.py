"""Read-only aggregate views: the Founder dashboard and the agent performance observatory."""

from fastapi import APIRouter

from lib.auth import get_settings
from lib.clock import MONTHS, aware, utcnow
from lib.db import db
from models.schemas import (
    ActivityLog,
    Agent,
    DashboardSummary,
    MetricPoint,
    MonthlyPoint,
    PerformanceSummary,
    Task,
    Transaction,
)
from routers.finance import last_months

dashboard_router = APIRouter(prefix="/dashboard", tags=["dashboard"])
performance_router = APIRouter(prefix="/performance", tags=["performance"])

OPEN_STATUSES = {"pending", "in_progress", "review"}


def _month_buckets() -> dict[tuple[int, int], dict]:
    return {
        (year, month): {"month": f"{MONTHS[month - 1]} {str(year)[2:]}", "revenue": 0.0, "expense": 0.0}
        for year, month in last_months()
    }


@dashboard_router.get("/summary", response_model=DashboardSummary)
async def dashboard_summary():
    agents = [Agent(**doc) for doc in await db.agents.find().sort("key", 1).to_list(50)]
    departments = await db.departments.count_documents({})
    customers = [doc for doc in await db.customers.find().to_list(300)]
    projects = await db.projects.find().to_list(200)

    task_docs = await db.tasks.find().sort("created_at", -1).to_list(500)
    tasks = [Task(**doc) for doc in task_docs]
    pipeline: dict[str, int] = {}
    for task in tasks:
        pipeline[task.status] = pipeline.get(task.status, 0) + 1
    completed = pipeline.get("completed", 0)

    txs = [Transaction(**doc) for doc in await db.transactions.find().sort("created_at", -1).to_list(1000)]
    revenue = sum(t.amount_inr for t in txs if t.kind == "revenue" and t.approval_status == "approved")
    expenses = sum(t.amount_inr for t in txs if t.kind == "expense" and t.approval_status == "approved")
    pending = [t for t in txs if t.approval_status == "pending" and t.kind == "expense"]

    buckets = _month_buckets()
    for t in txs:
        created = aware(t.created_at)
        if created and (created.year, created.month) in buckets and t.approval_status == "approved":
            buckets[(created.year, created.month)]["revenue" if t.kind == "revenue" else "expense"] += t.amount_inr

    activity = await db.activity_log.find().sort("created_at", -1).to_list(12)
    open_tasks = [t for t in tasks if t.status in OPEN_STATUSES][:8]

    return DashboardSummary(
        agents_total=len(agents),
        agents_working=sum(1 for a in agents if a.status == "Working"),
        departments_total=departments,
        customers_total=len(customers),
        active_customers=sum(1 for c in customers if c.get("status") == "active"),
        projects_active=sum(1 for p in projects if p.get("status") == "active"),
        tasks_open=sum(pipeline.get(s, 0) for s in OPEN_STATUSES),
        tasks_completed=completed,
        completion_rate=round(completed / len(tasks) * 100, 1) if tasks else 0.0,
        revenue_inr=round(revenue, 2),
        expenses_inr=round(expenses, 2),
        net_inr=round(revenue - expenses, 2),
        pending_approvals=len(pending),
        avg_performance=round(sum(a.performance_score for a in agents) / len(agents), 1) if agents else 0.0,
        pipeline=pipeline,
        revenue_series=[MonthlyPoint(**b) for b in buckets.values()],
        agent_spotlight=sorted(agents, key=lambda a: a.performance_score, reverse=True)[:4],
        pending_items=pending[:5],
        recent_activity=[ActivityLog(**doc) for doc in activity],
        open_tasks=open_tasks,
    )


@performance_router.get("/summary", response_model=PerformanceSummary)
async def performance_summary():
    agents = [Agent(**doc) for doc in await db.agents.find().sort("key", 1).to_list(50)]
    tasks = [Task(**doc) for doc in await db.tasks.find().to_list(800)]

    by_status: dict[str, int] = {}
    by_department: dict[str, int] = {}
    for task in tasks:
        by_status[task.status] = by_status.get(task.status, 0) + 1
        if task.department:
            by_department[task.department] = by_department.get(task.department, 0) + 1

    buckets = {key: 0 for key in last_months()}
    for task in tasks:
        if task.status != "completed":
            continue
        updated = aware(task.updated_at)
        if updated and (updated.year, updated.month) in buckets:
            buckets[(updated.year, updated.month)] += 1

    completed = by_status.get("completed", 0)
    settings = await get_settings()
    return PerformanceSummary(
        avg_score=round(sum(a.performance_score for a in agents) / len(agents), 1) if agents else 0.0,
        completion_rate=round(completed / len(tasks) * 100, 1) if tasks else 0.0,
        tasks_total=len(tasks),
        tasks_completed=completed,
        tasks_by_status=[MetricPoint(label=k, value=v) for k, v in sorted(by_status.items())],
        tasks_by_department=[MetricPoint(label=k, value=v) for k, v in sorted(by_department.items())],
        velocity_series=[
            MetricPoint(label=f"{MONTHS[m - 1]} {str(y)[2:]}", value=v) for (y, m), v in buckets.items()
        ],
        leaderboard=sorted(agents, key=lambda a: a.performance_score, reverse=True),
    )


@performance_router.get("/uptime")
async def uptime_probe():
    """Cheap liveness signal the dashboard header polls for the LLM/system status pill."""
    return {
        "status": "online",
        "server_time": utcnow().isoformat(),
        "agents": await db.agents.count_documents({}),
    }
