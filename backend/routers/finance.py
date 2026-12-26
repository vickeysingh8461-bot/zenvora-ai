"""Finance: INR ledger, revenue streams, pricing tiers and the Founder spend-approval gate."""

from fastapi import APIRouter, HTTPException

from lib.auth import get_settings
from lib.clock import MONTHS, aware, utcnow
from lib.db import db
from lib.store import log_activity
from models.schemas import (
    FinanceSummary,
    MetricPoint,
    MonthlyPoint,
    PricingPlan,
    Transaction,
    TransactionCreate,
    TransactionUpdate,
)

router = APIRouter(prefix="/finance", tags=["finance"])

PLAN_PRICES: dict[str, tuple[float, str, str]] = {
    "Basic": (499, "monthly", "1 dedicated AI agent, standard support, 500 tasks/mo"),
    "Professional": (1499, "monthly", "5 multi-agent workflows, priority inference, 2,500 tasks/mo"),
    "Business": (4999, "monthly", "Full 14-agent fleet, custom integrations, unlimited tasks"),
    "Enterprise": (15000, "custom", "Bespoke multi-agent company setup + dedicated human support"),
}


def last_months(count: int = 6) -> list[tuple[int, int]]:
    now = utcnow()
    year, month = now.year, now.month
    buckets: list[tuple[int, int]] = []
    for _ in range(count):
        buckets.append((year, month))
        month -= 1
        if month == 0:
            month = 12
            year -= 1
    return list(reversed(buckets))


@router.get("/summary", response_model=FinanceSummary)
async def finance_summary():
    settings = await get_settings()
    docs = await db.transactions.find().sort("created_at", -1).to_list(1000)
    txs = [Transaction(**doc) for doc in docs]
    customers = await db.customers.find().sort("created_at", -1).to_list(300)

    revenue = sum(t.amount_inr for t in txs if t.kind == "revenue" and t.approval_status == "approved")
    expenses = sum(t.amount_inr for t in txs if t.kind == "expense" and t.approval_status == "approved")
    pending = [t for t in txs if t.approval_status == "pending"]

    streams: dict[str, float] = {}
    for t in txs:
        if t.kind == "revenue" and t.approval_status == "approved":
            streams[t.category or "Other"] = streams.get(t.category or "Other", 0.0) + t.amount_inr

    buckets = {}
    for year, month in last_months():
        buckets[(year, month)] = {"month": f"{MONTHS[month - 1]} {str(year)[2:]}", "revenue": 0.0, "expense": 0.0}
    for t in txs:
        created = aware(t.created_at)
        if not created:
            continue
        key = (created.year, created.month)
        if key in buckets and t.approval_status == "approved":
            buckets[key]["revenue" if t.kind == "revenue" else "expense"] += t.amount_inr

    subscribers: dict[str, int] = {}
    for c in customers:
        if c.get("status") == "active":
            subscribers[c.get("plan", "Basic")] = subscribers.get(c.get("plan", "Basic"), 0) + 1

    plans = [
        PricingPlan(
            tier=f"{tier} Plan" if tier != "Enterprise" else "Enterprise Custom",
            price_inr=price,
            interval=interval,
            description=description,
            subscribers=subscribers.get(tier, 0),
        )
        for tier, (price, interval, description) in PLAN_PRICES.items()
    ]

    budget_total = float(settings.get("monthly_budget_inr", 0) or 0)
    return FinanceSummary(
        revenue_inr=round(revenue, 2),
        expenses_inr=round(expenses, 2),
        net_inr=round(revenue - expenses, 2),
        pending_approvals=len(pending),
        approved_spend_inr=round(expenses, 2),
        budget_total_inr=budget_total,
        budget_used_inr=round(expenses, 2),
        revenue_by_stream=[MetricPoint(label=k, value=round(v, 2)) for k, v in sorted(streams.items())],
        monthly_series=[MonthlyPoint(**b) for b in buckets.values()],
        plans=plans,
        pending=[t for t in pending if t.kind == "expense"][:20],
    )


@router.get("/transactions", response_model=list[Transaction])
async def list_transactions(kind: str | None = None, approval_status: str | None = None):
    query: dict = {}
    if kind:
        query["kind"] = kind
    if approval_status:
        query["approval_status"] = approval_status
    docs = await db.transactions.find(query).sort("created_at", -1).to_list(500)
    return [Transaction(**doc) for doc in docs]


@router.post("/transactions", response_model=Transaction, status_code=201)
async def create_transaction(payload: TransactionCreate):
    if payload.amount_inr < 0:
        raise HTTPException(status_code=400, detail="Amount cannot be negative")
    # Spend always parks at the Founder gate; incoming revenue is booked as approved.
    status = "pending" if payload.kind == "expense" else "approved"
    tx = Transaction(
        **payload.model_dump(),
        approval_status=status,
        decided_at=utcnow() if status == "approved" else None,
    )
    await db.transactions.insert_one(tx.model_dump())
    await log_activity(
        payload.requested_by or "AI Finance Agent",
        "Expense approval requested" if status == "pending" else "Revenue recorded",
        f"{tx.label} · ₹{tx.amount_inr:,.0f}",
        "warning" if status == "pending" else "success",
    )
    return tx


@router.patch("/transactions/{transaction_id}", response_model=Transaction)
async def decide_transaction(transaction_id: str, payload: TransactionUpdate):
    if payload.approval_status not in {"approved", "rejected"}:
        raise HTTPException(status_code=400, detail="Decision must be approved or rejected")
    doc = await db.transactions.find_one({"id": transaction_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Transaction not found")
    changes = {"approval_status": payload.approval_status, "decided_at": utcnow()}
    if payload.note:
        changes["note"] = payload.note
    await db.transactions.update_one({"id": transaction_id}, {"$set": changes})
    if doc.get("task_id"):
        await db.tasks.update_one({"id": doc["task_id"]}, {"$set": {"approval_status": payload.approval_status}})
    await log_activity(
        "Founder",
        f"Spend {payload.approval_status}",
        f"{doc['label']} · ₹{doc['amount_inr']:,.0f}",
        "success" if payload.approval_status == "approved" else "error",
    )
    doc.update(changes)
    return Transaction(**doc)
