"""UTC datetime helpers. BSON hands back naive datetimes — normalise on read, store aware on write."""

from datetime import datetime, timezone

MONTHS = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
]


def utcnow() -> datetime:
    """Aware UTC now — always store this, never datetime.utcnow()."""
    return datetime.now(timezone.utc)


def aware(dt: datetime | None) -> datetime | None:
    """Mongo returns naive UTC datetimes; comparing one against an aware now() raises TypeError."""
    if dt is None:
        return None
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)


def month_label(dt: datetime) -> str:
    return f"{MONTHS[dt.month - 1]} {dt.year}"
