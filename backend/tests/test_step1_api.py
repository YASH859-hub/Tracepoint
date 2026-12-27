import json
from pathlib import Path

import pytest
from httpx import AsyncClient
from sqlalchemy import select

from app.config import get_settings
from app.models import AuditLogModel
from tests.conftest import login_as


@pytest.mark.asyncio
async def test_health_unauthenticated(client: AsyncClient):
    resp = await client.get("/api/v1/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["database"] == "ok"
    assert body["status"] == "ok"
    assert "useLiveMlScore" in body


@pytest.mark.asyncio
async def test_protected_routes_require_auth(client: AsyncClient):
    for method, path in [
        ("GET", "/api/v1/snapshot"),
        ("GET", "/api/v1/incidents/inc-2026-0101"),
        ("GET", "/api/v1/events"),
        ("GET", "/api/v1/notes"),
        ("GET", "/api/v1/data-sources"),
        ("PATCH", "/api/v1/alerts/ALT-101"),
    ]:
        resp = await client.request(method, path)
        assert resp.status_code == 401, f"Expected 401 on {method} {path}, got {resp.status_code}"


@pytest.mark.asyncio
async def test_login_and_rbac_audit_logs(client: AsyncClient):
    # Bad password rejected
    bad = await client.post(
        "/api/v1/auth/login",
        json={"username": "marcus.chen", "password": "wrong-password"},
    )
    assert bad.status_code == 401

    # Standard analyst cannot view audit logs
    analyst_token = await login_as(client, "marcus.chen")
    me_resp = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {analyst_token}"},
    )
    assert me_resp.status_code == 200
    assert me_resp.json()["role"] == "analyst"

    forbidden = await client.get(
        "/api/v1/audit-logs",
        headers={"Authorization": f"Bearer {analyst_token}"},
    )
    assert forbidden.status_code == 403

    # Senior analyst can inspect audit logs
    senior_token = await login_as(client, "sarah.lindqvist")
    allowed = await client.get(
        "/api/v1/audit-logs",
        headers={"Authorization": f"Bearer {senior_token}"},
    )
    assert allowed.status_code == 200
    actions = [item["action"] for item in allowed.json()["items"]]
    assert "auth.login" in actions
    assert "auth.login_failed" in actions


@pytest.mark.asyncio
async def test_snapshot_exact_parity_with_ts_seed(client: AsyncClient):
    token = await login_as(client)
    resp = await client.get(
        "/api/v1/snapshot",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200
    api_snapshot = resp.json()

    seed_path = Path(get_settings().seed_json_path)
    ts_snapshot = json.loads(seed_path.read_text(encoding="utf-8"))["snapshot"]

    assert api_snapshot["generatedAt"] == ts_snapshot["generatedAt"]
    assert len(api_snapshot["incidents"]) == len(ts_snapshot["incidents"]) == 3
    assert len(api_snapshot["alerts"]) == len(ts_snapshot["alerts"]) == 8
    assert len(api_snapshot["events"]) == len(ts_snapshot["events"]) == 301
    assert len(api_snapshot["assets"]) == len(ts_snapshot["assets"]) == 19
    assert len(api_snapshot["identities"]) == len(ts_snapshot["identities"]) == 8
    assert len(api_snapshot["dataSources"]) == len(ts_snapshot["dataSources"]) == 8

    # Check exact camelCase structure & equality for events, incidents, alerts
    assert api_snapshot["events"][0] == ts_snapshot["events"][0]
    assert api_snapshot["alerts"][0] == ts_snapshot["alerts"][0]
    api_inc_by_id = {i["id"]: i for i in api_snapshot["incidents"]}
    ts_inc_by_id = {i["id"]: i for i in ts_snapshot["incidents"]}
    assert api_inc_by_id == ts_inc_by_id


@pytest.mark.asyncio
async def test_incident_by_id_and_404(client: AsyncClient):
    token = await login_as(client)
    headers = {"Authorization": f"Bearer {token}"}

    ok = await client.get("/api/v1/incidents/inc-2026-0101", headers=headers)
    assert ok.status_code == 200
    assert ok.json()["code"] == "INC-2026-0101"

    missing = await client.get("/api/v1/incidents/inc-nonexistent", headers=headers)
    assert missing.status_code == 404


@pytest.mark.asyncio
async def test_events_filtered_pagination_and_batch(client: AsyncClient):
    token = await login_as(client)
    headers = {"Authorization": f"Bearer {token}"}

    page1 = await client.get(
        "/api/v1/events?severity=critical&incidentOnly=true&limit=3&offset=0",
        headers=headers,
    )
    assert page1.status_code == 200
    p1 = page1.json()
    assert p1["limit"] == 3
    assert p1["offset"] == 0
    assert p1["total"] >= 3
    assert len(p1["items"]) == 3
    for ev in p1["items"]:
        assert ev["severity"] == "critical"
        assert ev["incidentId"] is not None

    # Search by username via identity join
    by_user = await client.get("/api/v1/events?q=elena.vance&limit=100", headers=headers)
    assert by_user.status_code == 200
    assert by_user.json()["total"] > 0

    # Batch lookup by IDs
    batch = await client.get(
        "/api/v1/events/batch?ids=EVT-0001,EVT-0279",
        headers=headers,
    )
    assert batch.status_code == 200
    ids = {e["id"] for e in batch.json()}
    assert ids == {"EVT-0001", "EVT-0279"}


@pytest.mark.asyncio
async def test_alert_triage_and_case_notes_persistence(client: AsyncClient, db_session_factory):
    token = await login_as(client, "sarah.lindqvist")
    headers = {"Authorization": f"Bearer {token}"}

    # Update alert status & assignee
    patch_resp = await client.patch(
        "/api/v1/alerts/ALT-105",
        headers=headers,
        json={"status": "triaging", "assignee": "marcus.chen"},
    )
    assert patch_resp.status_code == 200
    updated = patch_resp.json()
    assert updated["status"] == "triaging"
    assert updated["assignee"] == "marcus.chen"

    # Verify persisted in snapshot
    snap_resp = await client.get("/api/v1/snapshot", headers=headers)
    alt_105 = next(a for a in snap_resp.json()["alerts"] if a["id"] == "ALT-105")
    assert alt_105["status"] == "triaging"
    assert alt_105["assignee"] == "marcus.chen"

    # Create case note (author comes from JWT, control chars stripped)
    note_resp = await client.post(
        "/api/v1/notes",
        headers=headers,
        json={
            "targetType": "incident",
            "targetId": "inc-2026-0101",
            "text": "Confirmed token\x00 theft via VPN relay.",
        },
    )
    assert note_resp.status_code == 201
    created_note = note_resp.json()
    assert created_note["author"] == "sarah.lindqvist"
    assert "\x00" not in created_note["text"]

    # List notes persists across calls
    notes_resp = await client.get(
        "/api/v1/notes?targetType=incident&targetId=inc-2026-0101",
        headers=headers,
    )
    assert notes_resp.status_code == 200
    texts = [n["text"] for n in notes_resp.json()]
    assert any("Confirmed token theft" in t for t in texts)

    # Audit log recorded both alert.triage and note.create
    async with db_session_factory() as session:
        logs = (await session.execute(select(AuditLogModel))).scalars().all()
        actions = {l.action for l in logs}
        assert "alert.triage" in actions
        assert "note.create" in actions


@pytest.mark.asyncio
async def test_cors_restricted_to_frontend_origins(client: AsyncClient):
    allowed = await client.options(
        "/api/v1/health",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert allowed.headers.get("access-control-allow-origin") == "http://localhost:3000"

    disallowed = await client.options(
        "/api/v1/health",
        headers={
            "Origin": "https://evil.example",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert disallowed.headers.get("access-control-allow-origin") is None
