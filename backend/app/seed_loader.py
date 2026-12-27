import asyncio
import json
from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import AsyncSessionLocal
from app.models import (
    AlertModel,
    AnalystModel,
    AppMetadataModel,
    AssetModel,
    CaseNoteModel,
    DataSourceHealthModel,
    IdentityModel,
    IncidentModel,
    SecurityEventModel,
)
from app.security import hash_password


def _default_analysts() -> list[dict[str, str]]:
    settings = get_settings()
    return [
        {
            "id": "anl-sarah",
            "username": "sarah.lindqvist",
            "display_name": "Sarah Lindqvist",
            "role": "senior_analyst",
            "password": settings.default_analyst_password,
        },
        {
            "id": "anl-marcus",
            "username": "marcus.chen",
            "display_name": "Marcus Chen",
            "role": "analyst",
            "password": settings.default_analyst_password,
        },
        {
            "id": "anl-david",
            "username": "david.okafor",
            "display_name": "David Okafor",
            "role": "admin",
            "password": settings.default_admin_password,
        },
        {
            "id": "anl-priya",
            "username": "priya.nair",
            "display_name": "Priya Nair",
            "role": "analyst",
            "password": settings.default_analyst_password,
        },
    ]


async def ensure_default_analysts(db: AsyncSession) -> int:
    created = 0
    for item in _default_analysts():
        existing = await db.execute(
            select(AnalystModel).where(AnalystModel.username == item["username"])
        )
        if existing.scalar_one_or_none() is None:
            db.add(
                AnalystModel(
                    id=item["id"],
                    username=item["username"],
                    display_name=item["display_name"],
                    role=item["role"],
                    password_hash=hash_password(item["password"]),
                    is_active=True,
                )
            )
            created += 1
    await db.commit()
    return created


async def load_seed_data(
    db: AsyncSession,
    seed_path: str | Path | None = None,
    *,
    force: bool = False,
) -> dict[str, int]:
    await ensure_default_analysts(db)

    existing_incidents = (
        await db.execute(select(func.count()).select_from(IncidentModel))
    ).scalar_one()
    if existing_incidents > 0 and not force:
        return {"skipped": 1}

    path = Path(seed_path or get_settings().seed_json_path)
    if not path.exists():
        raise FileNotFoundError(
            f"Seed JSON file not found at {path}. Run scripts/export_seed.ts first."
        )

    payload = json.loads(path.read_text(encoding="utf-8"))
    snapshot = payload["snapshot"]
    notes = payload.get("notes", [])

    if force:
        for model in (
            CaseNoteModel,
            AlertModel,
            SecurityEventModel,
            IncidentModel,
            DataSourceHealthModel,
            AssetModel,
            IdentityModel,
            AppMetadataModel,
        ):
            await db.execute(model.__table__.delete())
        await db.commit()

    for item in snapshot["identities"]:
        db.add(
            IdentityModel(
                id=item["id"],
                username=item["username"],
                display_name=item["displayName"],
                role=item["role"],
                department=item["department"],
                privilege_level=item["privilegeLevel"],
                mfa_enabled=item["mfaEnabled"],
                risk_baseline=item["riskBaseline"],
                primary_asset_id=item.get("primaryAssetId"),
            )
        )

    for item in snapshot["assets"]:
        db.add(
            AssetModel(
                id=item["id"],
                hostname=item["hostname"],
                label=item["label"],
                ip=item["ip"],
                zone=item["zone"],
                kind=item["kind"],
                os=item["os"],
                owner=item["owner"],
                criticality=item["criticality"],
                tags=item["tags"],
            )
        )

    for item in snapshot["incidents"]:
        db.add(
            IncidentModel(
                id=item["id"],
                code=item["code"],
                title=item["title"],
                classification=item["classification"],
                status=item["status"],
                created_at=item["createdAt"],
                updated_at=item["updatedAt"],
                summary_sentences=item["summarySentences"],
                event_ids=item["eventIds"],
                alert_ids=item["alertIds"],
                asset_ids=item["assetIds"],
                identity_ids=item["identityIds"],
                stages=item["stages"],
                nodes=item["nodes"],
                edges=item["edges"],
                base_factors=item["baseFactors"],
                confidence=item["confidence"],
                recommended_actions=item["recommendedActions"],
                change_ticket_ref=item.get("changeTicketRef"),
            )
        )

    for idx, item in enumerate(snapshot["events"]):
        db.add(
            SecurityEventModel(
                id=item["id"],
                seq_order=idx,
                timestamp=item["timestamp"],
                source_system=item["sourceSystem"],
                category=item["category"],
                action=item["action"],
                summary=item["summary"],
                src_asset_id=item.get("srcAssetId"),
                dst_asset_id=item.get("dstAssetId"),
                src_ip=item["srcIp"],
                dst_ip=item["dstIp"],
                identity_id=item.get("identityId"),
                severity=item["severity"],
                detection_method=item["detectionMethod"],
                rule_id=item.get("ruleId"),
                rule_name=item.get("ruleName"),
                ml_anomaly_score=item["mlAnomalyScore"],
                confidence=item["confidence"],
                threat_intel_match=item["threatIntelMatch"],
                privilege_factor=item["privilegeFactor"],
                bytes_out=item.get("bytesOut"),
                incident_id=item.get("incidentId"),
                stage=item.get("stage"),
                tags=item["tags"],
                raw_log=item["rawLog"],
            )
        )

    for idx, item in enumerate(snapshot["alerts"]):
        db.add(
            AlertModel(
                id=item["id"],
                seq_order=idx,
                title=item["title"],
                description=item["description"],
                timestamp=item["timestamp"],
                severity=item["severity"],
                detection_method=item["detectionMethod"],
                rule_id=item.get("ruleId"),
                incident_id=item.get("incidentId"),
                event_ids=item["eventIds"],
                asset_ids=item["assetIds"],
                identity_ids=item["identityIds"],
                confidence=item["confidence"],
                ml_anomaly_score=item["mlAnomalyScore"],
                status=item["status"],
                assignee=item.get("assignee"),
            )
        )

    for idx, item in enumerate(snapshot["dataSources"]):
        db.add(
            DataSourceHealthModel(
                id=item["id"],
                seq_order=idx,
                name=item["name"],
                type=item["type"],
                status=item["status"],
                last_event_at=item["lastEventAt"],
                events_ingested=item["eventsIngested"],
                lag_seconds=item["lagSeconds"],
                coverage_note=item["coverageNote"],
            )
        )

    for item in notes:
        db.add(
            CaseNoteModel(
                id=item["id"],
                target_type=item["targetType"],
                target_id=item["targetId"],
                author=item["author"],
                text=item["text"],
                created_at=item["createdAt"],
            )
        )

    db.add(AppMetadataModel(key="generatedAt", value=snapshot["generatedAt"]))
    await db.commit()

    return {
        "identities": len(snapshot["identities"]),
        "assets": len(snapshot["assets"]),
        "incidents": len(snapshot["incidents"]),
        "events": len(snapshot["events"]),
        "alerts": len(snapshot["alerts"]),
        "dataSources": len(snapshot["dataSources"]),
        "notes": len(notes),
    }


async def _cli_main() -> None:
    async with AsyncSessionLocal() as session:
        counts = await load_seed_data(session)
        print(f"Seed import result: {counts}")


if __name__ == "__main__":
    asyncio.run(_cli_main())
