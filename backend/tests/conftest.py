from collections.abc import AsyncGenerator
from pathlib import Path

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import Base, create_engine_and_session, get_db
from app.main import create_app
from app.seed_loader import load_seed_data
from app.security import rate_limiter


@pytest.fixture
async def db_session_factory(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("APP_ENV", "test")
    get_settings.cache_clear()
    rate_limiter.reset()

    db_file = tmp_path / "test_tracepoint.db"
    engine, session_factory = create_engine_and_session(f"sqlite+aiosqlite:///{db_file}")

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with session_factory() as session:
        await load_seed_data(session)

    try:
        yield session_factory
    finally:
        await engine.dispose()
        get_settings.cache_clear()


@pytest.fixture
async def client(db_session_factory) -> AsyncGenerator[AsyncClient, None]:
    app = create_app()

    async def override_get_db() -> AsyncGenerator[AsyncSession, None]:
        async with db_session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as ac:
        yield ac


async def login_as(client: AsyncClient, username: str = "sarah.lindqvist", password: str | None = None) -> str:
    settings = get_settings()
    pw = password or (
        settings.default_admin_password
        if username == "david.okafor"
        else settings.default_analyst_password
    )
    resp = await client.post(
        "/api/v1/auth/login",
        json={"username": username, "password": pw},
    )
    assert resp.status_code == 200, resp.text
    return resp.json()["accessToken"]
