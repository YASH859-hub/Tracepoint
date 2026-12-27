from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import AlertModel, AnalystModel
from app.schemas import AlertSchema, UpdateAlertRequest
from app.security import get_current_analyst, record_audit_log

router = APIRouter(prefix="/alerts", tags=["alerts"])


@router.patch(
    "/{alert_id}",
    response_model=AlertSchema,
    response_model_exclude_none=True,
)
async def update_alert(
    alert_id: str,
    payload: UpdateAlertRequest,
    request: Request,
    analyst: AnalystModel = Depends(get_current_analyst),
    db: AsyncSession = Depends(get_db),
) -> AlertSchema:
    alert = (
        await db.execute(select(AlertModel).where(AlertModel.id == alert_id))
    ).scalar_one_or_none()
    if alert is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Alert {alert_id} not found.",
        )

    changes: dict[str, dict[str, str | None]] = {}
    if payload.status is not None and payload.status != alert.status:
        changes["status"] = {"from": alert.status, "to": payload.status}
        alert.status = payload.status
    if payload.assignee is not None and payload.assignee != alert.assignee:
        changes["assignee"] = {"from": alert.assignee, "to": payload.assignee}
        alert.assignee = payload.assignee

    if changes:
        await record_audit_log(
            db,
            analyst_username=analyst.username,
            analyst_role=analyst.role,
            action="alert.triage",
            target_type="alert",
            target_id=alert.id,
            details=changes,
            ip_address=request.client.host if request.client else None,
        )
        await db.commit()
        await db.refresh(alert)

    return AlertSchema.model_validate(alert)
