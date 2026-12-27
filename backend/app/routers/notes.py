from datetime import datetime, timezone
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import AlertModel, AnalystModel, CaseNoteModel, IncidentModel
from app.schemas import CaseNoteSchema, CreateCaseNoteRequest
from app.security import get_current_analyst, record_audit_log, sanitize_untrusted_text

router = APIRouter(prefix="/notes", tags=["notes"])


@router.get("", response_model=list[CaseNoteSchema])
async def list_case_notes(
    target_type: str | None = Query(default=None, alias="targetType"),
    target_id: str | None = Query(default=None, alias="targetId", max_length=64),
    analyst: AnalystModel = Depends(get_current_analyst),
    db: AsyncSession = Depends(get_db),
) -> list[CaseNoteSchema]:
    stmt = select(CaseNoteModel).order_by(CaseNoteModel.created_at.desc())
    if target_type is not None:
        stmt = stmt.where(CaseNoteModel.target_type == target_type)
    if target_id is not None:
        stmt = stmt.where(CaseNoteModel.target_id == target_id)
    rows = (await db.execute(stmt)).scalars().all()
    return [CaseNoteSchema.model_validate(r) for r in rows]


@router.post("", response_model=CaseNoteSchema, status_code=status.HTTP_201_CREATED)
async def create_case_note(
    payload: CreateCaseNoteRequest,
    request: Request,
    analyst: AnalystModel = Depends(get_current_analyst),
    db: AsyncSession = Depends(get_db),
) -> CaseNoteSchema:
    if payload.target_type == "incident":
        target = (
            await db.execute(select(IncidentModel.id).where(IncidentModel.id == payload.target_id))
        ).scalar_one_or_none()
    else:
        target = (
            await db.execute(select(AlertModel.id).where(AlertModel.id == payload.target_id))
        ).scalar_one_or_none()

    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"{payload.target_type} {payload.target_id} not found.",
        )

    note = CaseNoteModel(
        id=f"NOTE-{uuid.uuid4().hex[:8].upper()}",
        target_type=payload.target_type,
        target_id=payload.target_id,
        author=analyst.username,
        text=sanitize_untrusted_text(payload.text, max_length=2000),
        created_at=datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
    )
    db.add(note)
    await record_audit_log(
        db,
        analyst_username=analyst.username,
        analyst_role=analyst.role,
        action="note.create",
        target_type=payload.target_type,
        target_id=payload.target_id,
        details={"noteId": note.id},
        ip_address=request.client.host if request.client else None,
    )
    await db.commit()
    await db.refresh(note)
    return CaseNoteSchema.model_validate(note)
