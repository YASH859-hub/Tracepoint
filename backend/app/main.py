from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import AsyncSessionLocal
from app.routers import alerts, auth, events, health, incidents, notes, snapshot
from app.seed_loader import load_seed_data


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    if settings.app_env != "test":
        async with AsyncSessionLocal() as session:
            try:
                await load_seed_data(session)
            except FileNotFoundError:
                pass
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="TRACEPOINT SOC Investigation API",
        version="0.1.0",
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    api_prefix = "/api/v1"
    app.include_router(auth.router, prefix=api_prefix)
    app.include_router(auth.audit_router, prefix=api_prefix)
    app.include_router(snapshot.router, prefix=api_prefix)
    app.include_router(incidents.router, prefix=api_prefix)
    app.include_router(events.router, prefix=api_prefix)
    app.include_router(alerts.router, prefix=api_prefix)
    app.include_router(notes.router, prefix=api_prefix)
    app.include_router(health.router, prefix=api_prefix)

    return app


app = create_app()
