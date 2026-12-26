"""Customers / CRM: B2B + B2C accounts, subscription tiers and satisfaction."""

from fastapi import APIRouter, HTTPException, Query

from lib.db import db
from lib.store import log_activity
from models.schemas import Customer, CustomerCreate, CustomerUpdate

router = APIRouter(prefix="/customers", tags=["customers"])


@router.get("", response_model=list[Customer])
async def list_customers(
    status: str | None = Query(default=None),
    plan: str | None = Query(default=None),
):
    query: dict = {}
    if status:
        query["status"] = status
    if plan:
        query["plan"] = plan
    docs = await db.customers.find(query).sort("created_at", -1).to_list(300)
    return [Customer(**doc) for doc in docs]


@router.post("", response_model=Customer, status_code=201)
async def create_customer(payload: CustomerCreate):
    customer = Customer(**payload.model_dump())
    await db.customers.insert_one(customer.model_dump())
    await log_activity("AI Sales Agent", "Customer added", f"{customer.name} · {customer.company}".strip(" ·"), "success")
    return customer


@router.patch("/{customer_id}", response_model=Customer)
async def update_customer(customer_id: str, payload: CustomerUpdate):
    doc = await db.customers.find_one({"id": customer_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Customer not found")
    changes = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
    if changes:
        await db.customers.update_one({"id": customer_id}, {"$set": changes})
        await log_activity("Founder", f"Customer updated: {doc['name']}", ", ".join(f"{k}={v}" for k, v in changes.items()))
    doc.update(changes)
    return Customer(**doc)


@router.delete("/{customer_id}", status_code=204)
async def delete_customer(customer_id: str):
    doc = await db.customers.find_one({"id": customer_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Customer not found")
    await db.customers.delete_one({"id": customer_id})
    await log_activity("Founder", "Customer removed", doc["name"], "error")
