from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import AnalystModel, AuditLogModel
from app.schemas import (
    AnalystProfileSchema,
    AuditLogSchema,
    LoginRequest,
    LoginResponse,
    PaginatedAuditLogsResponse,
)
from app.security import (
    create_access_token,
    enforce_rate_limit,
    get_current_analyst,
    record_audit_log,
    require_roles,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post(
    "/login",
    response_model=LoginResponse,
    dependencies=[Depends(enforce_rate_limit)],
)
async def login(
    payload: LoginRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> LoginResponse:
    username = payload.username.strip()
    result = await db.execute(
        select(AnalystModel).where(AnalystModel.username == username)
    )
    analyst = result.scalar_one_or_none()
    client_ip = request.client.host if request.client else None

    if analyst is None or not analyst.is_active or not verify_password(payload.password, analyst.password_hash):
        await record_audit_log(
            db,
            analyst_username=username,
            analyst_role="unknown",
            action="auth.login_failed",
            target_type="analyst",
            target_id=username,
            details={"reason": "invalid_credentials"},
            ip_address=client_ip,
        )
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
        )

    token = create_access_token(analyst.username, analyst.role, analyst.display_name)
    await record_audit_log(
        db,
        analyst_username=analyst.username,
        analyst_role=analyst.role,
        action="auth.login",
        target_type="analyst",
        target_id=analyst.username,
        details={"role": analyst.role},
        ip_address=client_ip,
    )
    await db.commit()

    return LoginResponse(
        access_token=token,
        analyst=AnalystProfileSchema(
            username=analyst.username,
            display_name=analyst.display_name,
            role=analyst.role,  # type: ignore[arg-type]
        ),
    )


@router.get("/me", response_model=AnalystProfileSchema)
async def get_me(
    analyst: AnalystModel = Depends(get_current_analyst),
) -> AnalystProfileSchema:
    return AnalystProfileSchema(
        username=analyst.username,
        display_name=analyst.display_name,
        role=analyst.role,  # type: ignore[arg-type]
    )


audit_router = APIRouter(tags=["audit"])


@audit_router.get(
    "/audit-logs",
    response_model=PaginatedAuditLogsResponse,
    response_model_exclude_none=True,
)
async def list_audit_logs(
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    analyst: AnalystModel = Depends(require_roles("senior_analyst", "admin")),
    db: AsyncSession = Depends(get_db),
) -> PaginatedAuditLogsResponse:
    total = (await db.execute(select(func.count()).select_from(AuditLogModel))).scalar_one()
    rows = (
        await db.execute(
            select(AuditLogModel)
            .order_by(AuditLogModel.timestamp.desc())
            .limit(limit)
            .offset(offset)
        )
    ).scalars().all()
    return PaginatedAuditLogsResponse(
        items=[AuditLogSchema.model_validate(r) for r in rows],
        total=total,
        limit=limit,
        offset=offset,
    )
