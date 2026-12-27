from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import AnalystModel, IncidentModel
from app.schemas import IncidentSchema
from app.security import get_current_analyst

router = APIRouter(prefix="/incidents", tags=["incidents"])


@router.get(
    "/{incident_id}",
    response_model=IncidentSchema,
    response_model_exclude_none=True,
)
async def get_incident_by_id(
    incident_id: str,
    analyst: AnalystModel = Depends(get_current_analyst),
    db: AsyncSession = Depends(get_db),
) -> IncidentSchema:
    row = (
        await db.execute(select(IncidentModel).where(IncidentModel.id == incident_id))
    ).scalar_one_or_none()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Incident {incident_id} not found.",
        )
    return IncidentSchema.model_validate(row)
