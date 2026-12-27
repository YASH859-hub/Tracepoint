from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import (
    AlertModel,
    AnalystModel,
    AppMetadataModel,
    AssetModel,
    DataSourceHealthModel,
    IdentityModel,
    IncidentModel,
    SecurityEventModel,
)
from app.schemas import (
    AlertSchema,
    AssetSchema,
    DashboardSnapshotSchema,
    DataSourceHealthSchema,
    IdentitySchema,
    IncidentSchema,
    SecurityEventSchema,
)
from app.security import get_current_analyst

router = APIRouter(tags=["snapshot"])


@router.get(
    "/snapshot",
    response_model=DashboardSnapshotSchema,
    response_model_exclude_none=True,
)
async def get_snapshot(
    analyst: AnalystModel = Depends(get_current_analyst),
    db: AsyncSession = Depends(get_db),
) -> DashboardSnapshotSchema:
    incidents = (await db.execute(select(IncidentModel).order_by(IncidentModel.id.asc()))).scalars().all()
    alerts = (await db.execute(select(AlertModel).order_by(AlertModel.seq_order.asc()))).scalars().all()
    events = (
        await db.execute(select(SecurityEventModel).order_by(SecurityEventModel.seq_order.asc()))
    ).scalars().all()
    assets = (await db.execute(select(AssetModel))).scalars().all()
    identities = (await db.execute(select(IdentityModel))).scalars().all()
    data_sources = (
        await db.execute(select(DataSourceHealthModel).order_by(DataSourceHealthModel.seq_order.asc()))
    ).scalars().all()
    meta = (
        await db.execute(select(AppMetadataModel).where(AppMetadataModel.key == "generatedAt"))
    ).scalar_one_or_none()

    return DashboardSnapshotSchema(
        incidents=[IncidentSchema.model_validate(i) for i in incidents],
        alerts=[AlertSchema.model_validate(a) for a in alerts],
        events=[SecurityEventSchema.model_validate(e) for e in events],
        assets=[AssetSchema.model_validate(a) for a in assets],
        identities=[IdentitySchema.model_validate(i) for i in identities],
        data_sources=[DataSourceHealthSchema.model_validate(d) for d in data_sources],
        generated_at=meta.value if meta else "",
    )
