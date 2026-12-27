from pathlib import Path

from fastapi import APIRouter, Depends
import redis.asyncio as aioredis
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import get_db
from app.models import AnalystModel, DataSourceHealthModel
from app.schemas import DataSourceHealthSchema, HealthResponse
from app.security import get_current_analyst

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse, response_model_exclude_none=True)
async def health_check(db: AsyncSession = Depends(get_db)) -> HealthResponse:
    settings = get_settings()
    db_status = "ok"
    try:
        await db.execute(text("SELECT 1"))
    except Exception:
        db_status = "error"

    redis_status = "ok"
    try:
        client = aioredis.from_url(settings.redis_url, socket_connect_timeout=0.5, socket_timeout=0.5)
        try:
            await client.ping()
        finally:
            await client.aclose()
    except Exception:
        redis_status = "error"

    model_exists = Path(settings.ml_model_path).exists()
    overall = "ok" if db_status == "ok" else "degraded"

    return HealthResponse(
        status=overall,  # type: ignore[arg-type]
        database=db_status,  # type: ignore[arg-type]
        redis=redis_status,  # type: ignore[arg-type]
        ml_model_version=settings.ml_model_version if model_exists else None,
        use_live_ml_score=settings.use_live_ml_score,
    )


@router.get("/data-sources", response_model=list[DataSourceHealthSchema])
async def get_data_sources(
    analyst: AnalystModel = Depends(get_current_analyst),
    db: AsyncSession = Depends(get_db),
) -> list[DataSourceHealthSchema]:
    rows = (
        await db.execute(
            select(DataSourceHealthModel).order_by(DataSourceHealthModel.seq_order.asc())
        )
    ).scalars().all()
    return [DataSourceHealthSchema.model_validate(r) for r in rows]
