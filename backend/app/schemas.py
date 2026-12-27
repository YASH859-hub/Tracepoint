from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator
from pydantic.alias_generators import to_camel


class CamelModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
    )


NetworkZone = Literal["external", "identity", "workstations", "servers", "cloud", "database"]
Severity = Literal["low", "medium", "high", "critical"]
DetectionMethod = Literal["Rule", "ML"]
EdgeBasis = Literal["observed", "inferred"]
IncidentStatus = Literal["open", "investigating", "contained", "resolved"]
DataSourceStatus = Literal["healthy", "degraded", "offline"]
IncidentClassification = Literal[
    "suspected_intrusion", "authorized_maintenance", "operational_anomaly"
]
IncidentStageKey = Literal[
    "initial_access",
    "privilege_change",
    "lateral_movement",
    "data_access",
    "exfiltration",
    "maintenance",
]
AlertStatus = Literal[
    "open", "triaging", "escalated", "acknowledged", "benign", "resolved"
]
MitigationActionId = Literal[
    "session_revocation", "endpoint_containment", "privilege_removal"
]
EventCategory = Literal[
    "auth", "privilege", "network", "process", "database", "storage", "dns", "endpoint"
]
AssetKind = Literal[
    "external_host",
    "idp",
    "directory",
    "workstation",
    "server",
    "cloud_gateway",
    "cloud_storage",
    "database",
]
PrivilegeLevel = Literal["standard", "elevated", "privileged", "service"]
NodeRole = Literal["primary", "secondary", "background", "origin", "target"]
AnalystRole = Literal["analyst", "senior_analyst", "admin"]

RawLogScalar = str | int | float | bool | None


class IdentitySchema(CamelModel):
    id: str
    username: str
    display_name: str
    role: str
    department: str
    privilege_level: PrivilegeLevel
    mfa_enabled: bool
    risk_baseline: float
    primary_asset_id: str | None = None


class AssetSchema(CamelModel):
    id: str
    hostname: str
    label: str
    ip: str
    zone: NetworkZone
    kind: AssetKind
    os: str
    owner: str
    criticality: float
    tags: list[str]


class SecurityEventSchema(CamelModel):
    id: str
    timestamp: str
    source_system: str
    category: EventCategory
    action: str
    summary: str
    src_asset_id: str | None = None
    dst_asset_id: str | None = None
    src_ip: str
    dst_ip: str
    identity_id: str | None = None
    severity: Severity
    detection_method: DetectionMethod
    rule_id: str | None = None
    rule_name: str | None = None
    ml_anomaly_score: float
    confidence: float
    threat_intel_match: float
    privilege_factor: float
    bytes_out: int | None = None
    incident_id: str | None = None
    stage: IncidentStageKey | None = None
    tags: list[str]
    raw_log: dict[str, RawLogScalar]


class CaseNoteSchema(CamelModel):
    id: str
    target_type: Literal["alert", "incident"]
    target_id: str
    author: str
    text: str
    created_at: str


class CreateCaseNoteRequest(CamelModel):
    target_type: Literal["alert", "incident"]
    target_id: str = Field(..., min_length=1, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    text: str = Field(..., min_length=1, max_length=2000)

    @field_validator("text")
    @classmethod
    def strip_and_check_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Case note text must not be blank.")
        return cleaned


class AlertSchema(CamelModel):
    id: str
    title: str
    description: str
    timestamp: str
    severity: Severity
    detection_method: DetectionMethod
    rule_id: str | None = None
    incident_id: str | None = None
    event_ids: list[str]
    asset_ids: list[str]
    identity_ids: list[str]
    confidence: float
    ml_anomaly_score: float
    status: AlertStatus
    assignee: str | None = None


class UpdateAlertRequest(CamelModel):
    status: AlertStatus | None = None
    assignee: str | None = Field(default=None, min_length=1, max_length=64)

    @field_validator("assignee")
    @classmethod
    def clean_assignee(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Assignee cannot be blank.")
        return cleaned


class EvidenceSentenceSchema(CamelModel):
    id: str
    text: str
    event_ids: list[str]
    basis: EdgeBasis


class RiskFactorsSchema(CamelModel):
    ml_anomaly: float
    chain_progression: float
    asset_criticality: float
    rule_severity: float
    privilege: float
    threat_intel: float


class GraphNodeSchema(CamelModel):
    id: str
    asset_id: str
    label: str
    sublabel: str
    ip: str
    zone: NetworkZone
    kind: AssetKind
    criticality: float
    role_in_incident: NodeRole
    related_event_ids: list[str]
    identity_names: list[str]
    risk_contribution: float
    confidence: float
    why_included: str
    first_seen: str | None = None
    last_seen: str | None = None


class GraphEdgeSchema(CamelModel):
    id: str
    source: str
    target: str
    label: str
    protocol: str
    basis: EdgeBasis
    suspected_path: bool
    event_ids: list[str]
    confidence: float
    why_exists: str
    score_effect: float
    first_seen: str
    last_seen: str
    incident_id: str | None = None
    stage: IncidentStageKey | None = None
    bytes_transferred: int | None = None
    identity_id: str | None = None


class IncidentStageSchema(CamelModel):
    key: IncidentStageKey
    label: str
    timestamp: str
    summary: str
    event_ids: list[str]
    node_ids: list[str]
    edge_ids: list[str]
    mitre_ref: str | None = None


class IncidentSchema(CamelModel):
    id: str
    code: str
    title: str
    classification: IncidentClassification
    status: IncidentStatus
    created_at: str
    updated_at: str
    summary_sentences: list[EvidenceSentenceSchema]
    event_ids: list[str]
    alert_ids: list[str]
    asset_ids: list[str]
    identity_ids: list[str]
    stages: list[IncidentStageSchema]
    nodes: list[GraphNodeSchema]
    edges: list[GraphEdgeSchema]
    base_factors: RiskFactorsSchema
    confidence: float
    recommended_actions: list[MitigationActionId]
    change_ticket_ref: str | None = None


class DataSourceHealthSchema(CamelModel):
    id: str
    name: str
    type: str
    status: DataSourceStatus
    last_event_at: str
    events_ingested: int
    lag_seconds: int
    coverage_note: str


class DashboardSnapshotSchema(CamelModel):
    incidents: list[IncidentSchema]
    alerts: list[AlertSchema]
    events: list[SecurityEventSchema]
    assets: list[AssetSchema]
    identities: list[IdentitySchema]
    data_sources: list[DataSourceHealthSchema]
    generated_at: str


class PaginatedEventsResponse(CamelModel):
    items: list[SecurityEventSchema]
    total: int
    limit: int
    offset: int


class LoginRequest(CamelModel):
    username: str = Field(..., min_length=1, max_length=64)
    password: str = Field(..., min_length=1, max_length=128)


class AnalystProfileSchema(CamelModel):
    username: str
    display_name: str
    role: AnalystRole


class LoginResponse(CamelModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    analyst: AnalystProfileSchema


class AuditLogSchema(CamelModel):
    id: str
    timestamp: str
    analyst_username: str
    analyst_role: str
    action: str
    target_type: str
    target_id: str
    details: dict[str, Any]
    ip_address: str | None = None


class PaginatedAuditLogsResponse(CamelModel):
    items: list[AuditLogSchema]
    total: int
    limit: int
    offset: int


class HealthResponse(CamelModel):
    status: Literal["ok", "degraded"]
    database: Literal["ok", "error"]
    redis: Literal["ok", "not_configured", "error"]
    ml_model_version: str | None = None
    use_live_ml_score: bool = False
