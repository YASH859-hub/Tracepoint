export type NetworkZone =
  | 'external'
  | 'identity'
  | 'workstations'
  | 'servers'
  | 'cloud'
  | 'database';

export type Severity = 'low' | 'medium' | 'high' | 'critical';

export type DetectionMethod = 'Rule' | 'ML';

export type EdgeBasis = 'observed' | 'inferred';

export type IncidentStatus = 'open' | 'investigating' | 'contained' | 'resolved';

export type DataSourceStatus = 'healthy' | 'degraded' | 'offline';

export interface Identity {
  id: string;
  username: string;
  displayName: string;
  role: string;
  department: string;
  privilegeLevel: 'standard' | 'elevated' | 'privileged' | 'service';
  mfaEnabled: boolean;
  riskBaseline: number; // 0..1
  primaryAssetId?: string;
}

export interface Asset {
  id: string;
  hostname: string;
  label: string;
  ip: string;
  zone: NetworkZone;
  kind:
    | 'external_host'
    | 'idp'
    | 'directory'
    | 'workstation'
    | 'server'
    | 'cloud_gateway'
    | 'cloud_storage'
    | 'database';
  os: string;
  owner: string;
  criticality: number; // 0..1
  tags: string[];
}

export interface SecurityEvent {
  id: string;
  timestamp: string; // ISO-8601 UTC
  sourceSystem: string;
  category:
    | 'auth'
    | 'privilege'
    | 'network'
    | 'process'
    | 'database'
    | 'storage'
    | 'dns'
    | 'endpoint';
  action: string;
  summary: string;
  srcAssetId?: string;
  dstAssetId?: string;
  srcIp: string;
  dstIp: string;
  identityId?: string;
  severity: Severity;
  detectionMethod: DetectionMethod;
  ruleId?: string;
  ruleName?: string;
  mlAnomalyScore: number; // 0..1 simulated mock ML input
  confidence: number; // 0..1 separate from risk
  threatIntelMatch: number; // 0..1
  privilegeFactor: number; // 0..1
  bytesOut?: number;
  incidentId?: string;
  stage?: IncidentStageKey;
  tags: string[];
  rawLog: Record<string, string | number | boolean | null>;
}

export type IncidentStageKey =
  | 'initial_access'
  | 'privilege_change'
  | 'lateral_movement'
  | 'data_access'
  | 'exfiltration'
  | 'maintenance';

export type AlertStatus = 'open' | 'triaging' | 'escalated' | 'acknowledged' | 'benign' | 'resolved';

export interface CaseNote {
  id: string;
  targetType: 'alert' | 'incident';
  targetId: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface Alert {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  severity: Severity;
  detectionMethod: DetectionMethod;
  ruleId?: string;
  incidentId?: string;
  eventIds: string[];
  assetIds: string[];
  identityIds: string[];
  confidence: number; // 0..1
  mlAnomalyScore: number; // 0..1 (simulated)
  status: AlertStatus;
  assignee?: string;
}

export interface EvidenceSentence {
  id: string;
  text: string;
  eventIds: string[];
  basis: EdgeBasis;
}

export interface RiskFactors {
  mlAnomaly: number; // 0..1 (simulated)
  chainProgression: number; // 0..1
  assetCriticality: number; // 0..1
  ruleSeverity: number; // 0..1
  privilege: number; // 0..1
  threatIntel: number; // 0..1
}

export interface RiskContribution {
  factor: keyof RiskFactors;
  label: string;
  weight: number;
  rawValue: number; // 0..1
  weightedPoints: number;
  isSimulatedMl?: boolean;
  rationale: string;
}

export interface RiskScoreBreakdown {
  score: number; // 0..100 rounded
  band: Severity;
  bandLabel: 'Low' | 'Medium' | 'High' | 'Critical';
  confidence: number; // 0..1 separate from risk
  factors: RiskFactors;
  contributions: RiskContribution[];
  formulaNote: string;
}

export interface GraphNode {
  id: string;
  assetId: string;
  label: string;
  sublabel: string;
  ip: string;
  zone: NetworkZone;
  kind: Asset['kind'];
  criticality: number;
  roleInIncident: 'primary' | 'secondary' | 'background' | 'origin' | 'target';
  relatedEventIds: string[];
  identityNames: string[];
  riskContribution: number;
  confidence: number;
  whyIncluded: string;
  firstSeen?: string;
  lastSeen?: string;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  protocol: string;
  basis: EdgeBasis; // solid = observed, dashed = inferred
  suspectedPath: boolean; // animated red if true
  eventIds: string[];
  confidence: number; // 0..1
  whyExists: string;
  scoreEffect: number; // points attributable to this edge
  firstSeen: string;
  lastSeen: string;
  incidentId?: string;
  stage?: IncidentStageKey;
  bytesTransferred?: number;
  identityId?: string;
}

export interface IncidentStage {
  key: IncidentStageKey;
  label: string;
  timestamp: string;
  summary: string;
  eventIds: string[];
  nodeIds: string[];
  edgeIds: string[];
  mitreRef?: string;
}

export interface Incident {
  id: string;
  code: string;
  title: string;
  classification: 'suspected_intrusion' | 'authorized_maintenance' | 'operational_anomaly';
  status: IncidentStatus;
  createdAt: string;
  updatedAt: string;
  summarySentences: EvidenceSentence[];
  eventIds: string[];
  alertIds: string[];
  assetIds: string[];
  identityIds: string[];
  stages: IncidentStage[];
  nodes: GraphNode[];
  edges: GraphEdge[];
  baseFactors: RiskFactors;
  confidence: number; // 0..1 separate from risk
  recommendedActions: MitigationActionId[];
  changeTicketRef?: string;
}

export interface DataSourceHealth {
  id: string;
  name: string;
  type: string;
  status: DataSourceStatus;
  lastEventAt: string;
  eventsIngested: number;
  lagSeconds: number;
  coverageNote: string;
}

export type MitigationActionId =
  | 'session_revocation'
  | 'endpoint_containment'
  | 'privilege_removal';

export interface MitigationAction {
  id: MitigationActionId;
  title: string;
  shortLabel: string;
  description: string;
  targetLabel: string;
  operationalImpact: string;
  assumptions: string[];
  limitations: string[];
}

export interface SimulationResult {
  incidentId: string;
  actionIds: MitigationActionId[];
  originalRisk: RiskScoreBreakdown;
  simulatedRisk: RiskScoreBreakdown;
  removedEdgeIds: string[];
  weakenedEdgeIds: string[];
  containedNodeIds: string[];
  residualEdgeIds: string[];
  residualExposureSummary: string;
  affectedLinks: Array<{
    edgeId: string;
    label: string;
    sourceLabel: string;
    targetLabel: string;
    effect: 'severed' | 'weakened' | 'residual';
    reason: string;
    eventIds: string[];
  }>;
  assumptions: string[];
  limitations: string[];
  disclaimer: string;
}

export interface DashboardSnapshot {
  incidents: Incident[];
  alerts: Alert[];
  events: SecurityEvent[];
  assets: Asset[];
  identities: Identity[];
  dataSources: DataSourceHealth[];
  generatedAt: string;
}
