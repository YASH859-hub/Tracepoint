from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import cast, func, or_, select, String
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import AnalystModel, IdentityModel, SecurityEventModel
from app.schemas import (
    DetectionMethod,
    EventCategory,
    PaginatedEventsResponse,
    SecurityEventSchema,
    Severity,
)
from app.security import get_current_analyst

router = APIRouter(prefix="/events", tags=["events"])


@router.get(
    "/batch",
    response_model=list[SecurityEventSchema],
    response_model_exclude_none=True,
)
async def get_events_by_ids(
    ids: list[str] = Query(..., description="Event IDs (repeated or comma-separated)"),
    analyst: AnalystModel = Depends(get_current_analyst),
    db: AsyncSession = Depends(get_db),
) -> list[SecurityEventSchema]:
    flat_ids: list[str] = []
    for raw in ids:
        for part in raw.split(","):
            trimmed = part.strip()
            if trimmed:
                flat_ids.append(trimmed)

    if len(flat_ids) > 500:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At most 500 event IDs may be requested at once.",
        )
    if not flat_ids:
        return []

    rows = (
        await db.execute(
            select(SecurityEventModel)
            .where(SecurityEventModel.id.in_(flat_ids))
            .order_by(SecurityEventModel.seq_order.asc())
        )
    ).scalars().all()
    return [SecurityEventSchema.model_validate(r) for r in rows]


@router.get(
    "",
    response_model=PaginatedEventsResponse,
    response_model_exclude_none=True,
)
async def list_events(
    q: str | None = Query(default=None, max_length=120),
    severity: Severity | None = Query(default=None),
    detection_method: DetectionMethod | None = Query(default=None, alias="detectionMethod"),
    category: EventCategory | None = Query(default=None),
    incident_id: str | None = Query(default=None, alias="incidentId", max_length=64),
    incident_only: bool = Query(default=False, alias="incidentOnly"),
    limit: int = Query(default=50, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    analyst: AnalystModel = Depends(get_current_analyst),
    db: AsyncSession = Depends(get_db),
) -> PaginatedEventsResponse:
    stmt = select(SecurityEventModel)
    count_stmt = select(func.count()).select_from(SecurityEventModel)

    filters = []
    if severity is not None:
        filters.append(SecurityEventModel.severity == severity)
    if detection_method is not None:
        filters.append(SecurityEventModel.detection_method == detection_method)
    if category is not None:
        filters.append(SecurityEventModel.category == category)
    if incident_id is not None:
        filters.append(SecurityEventModel.incident_id == incident_id)
    if incident_only:
        filters.append(SecurityEventModel.incident_id.is_not(None))

    if q is not None and q.strip():
        needle = f"%{q.strip().lower()}%"
        matching_identity_ids = (
            await db.execute(
                select(IdentityModel.id).where(
                    func.lower(IdentityModel.username).like(needle)
                )
            )
        ).scalars().all()
        search_clauses = [
            func.lower(SecurityEventModel.id).like(needle),
            func.lower(SecurityEventModel.action).like(needle),
            func.lower(SecurityEventModel.summary).like(needle),
            func.lower(SecurityEventModel.src_ip).like(needle),
            func.lower(SecurityEventModel.dst_ip).like(needle),
            func.lower(SecurityEventModel.source_system).like(needle),
            func.lower(func.coalesce(SecurityEventModel.rule_id, "")).like(needle),
            func.lower(cast(SecurityEventModel.tags, String)).like(needle),
        ]
        if matching_identity_ids:
            search_clauses.append(SecurityEventModel.identity_id.in_(matching_identity_ids))
        filters.append(or_(*search_clauses))

    if filters:
        stmt = stmt.where(*filters)
        count_stmt = count_stmt.where(*filters)

    total = (await db.execute(count_stmt)).scalar_one()
    rows = (
        await db.execute(
            stmt.order_by(SecurityEventModel.timestamp.desc(), SecurityEventModel.seq_order.desc())
            .limit(limit)
            .offset(offset)
        )
    ).scalars().all()

    return PaginatedEventsResponse(
        items=[SecurityEventSchema.model_validate(r) for r in rows],
        total=total,
        limit=limit,
        offset=offset,
    )
