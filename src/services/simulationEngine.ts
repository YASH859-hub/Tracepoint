import type {
  Incident,
  MitigationAction,
  MitigationActionId,
  SecurityEvent,
  SimulationResult,
} from '../types/security';
import { computeFullIncidentRisk, computeRiskBreakdown } from './riskEngine';

export const MITIGATION_ACTIONS: MitigationAction[] = [
  {
    id: 'session_revocation',
    title: 'Revoke Active Sessions',
    shortLabel: 'Session Revocation',
    description:
      'Invalidates active SSO refresh tokens and VPN tunnels associated with the affected identity to interrupt external access.',
    targetLabel: 'Identity session tokens & VPN tunnel',
    operationalImpact: 'Low — forces affected user to re-authenticate with fresh MFA.',
    assumptions: [
      'Session token revocation propagates across IdP and VPN gateway immediately.',
      'No unmanaged long-lived API keys remain outside the IdP token plane.',
    ],
    limitations: [
      'Does not reverse data already transferred prior to revocation.',
      'Does not remove persistent local credentials or SSH keys already copied to internal hosts.',
    ],
  },
  {
    id: 'endpoint_containment',
    title: 'Contain Affected Endpoints',
    shortLabel: 'Endpoint Containment',
    description:
      'Isolates primary workstation and staging application server from lateral and outbound network paths while preserving forensic telemetry.',
    targetLabel: 'wks-fin-104 & srv-app-03 (or incident primary hosts)',
    operationalImpact: 'High — interrupts legitimate finance application sessions on contained hosts.',
    assumptions: [
      'EDR agent isolation policy blocks non-management east-west and egress sockets.',
      'Cloud staging bucket cannot receive direct pushes without the isolated host path.',
    ],
    limitations: [
      'Inferred links on secondary hosts (such as wks-eng-208) remain exposed unless separately triaged.',
      'Does not revoke elevated directory group permissions on its own.',
    ],
  },
  {
    id: 'privilege_removal',
    title: 'Remove Elevated Privileges',
    shortLabel: 'Privilege Removal',
    description:
      'Strips unapproved elevated directory group memberships (e.g. DB-ReadAdmin) and invalidates cached database read scopes.',
    targetLabel: 'Directory RBAC role bindings (DB-ReadAdmin)',
    operationalImpact: 'Medium — may pause legitimate batch or analyst queries relying on the group.',
    assumptions: [
      'Database role checks honor refreshed directory group claims without extended cache grace periods.',
      'Secondary service accounts were not granted duplicate entitlements.',
    ],
    limitations: [
      'Does not disconnect active interactive OS shells already open on compromised hosts.',
      'Existing staged archives in cloud storage remain accessible until bucket policies are updated.',
    ],
  },
];

export function runDefensiveSimulation(
  incident: Incident,
  actionIds: MitigationActionId[],
  allEvents: SecurityEvent[],
  assetCriticalityMap: Map<string, number>
): SimulationResult {
  const originalRisk = computeFullIncidentRisk(incident, allEvents, assetCriticalityMap);
  const selected = new Set<MitigationActionId>(actionIds);
  const nodeLabelMap = new Map(incident.nodes.map((n) => [n.id, n.label]));

  const removedEdgeIds = new Set<string>();
  const weakenedEdgeIds = new Set<string>();
  const containedNodeIds = new Set<string>();
  const affectedLinks: SimulationResult['affectedLinks'] = [];

  for (const edge of incident.edges) {
    if (!edge.incidentId) continue;

    let effect: 'severed' | 'weakened' | 'residual' = 'residual';
    let reason = 'Unaddressed by the currently selected mitigation set.';

    if (selected.has('session_revocation')) {
      if (edge.stage === 'initial_access') {
        effect = 'severed';
        reason = 'Active SSO session and VPN relay tunnel invalidated.';
      } else if (edge.basis === 'inferred' && edge.stage === 'lateral_movement') {
        effect = 'weakened';
        reason = 'Token revocation limits new reuse attempts but requires host verification.';
      }
    }

    if (selected.has('endpoint_containment')) {
      if (
        edge.source === 'ast-wks-fin-104' ||
        edge.target === 'ast-wks-fin-104' ||
        edge.source === 'ast-srv-app-03' ||
        edge.target === 'ast-srv-app-03' ||
        edge.source === 'ast-srv-archive-02' ||
        edge.target === 'ast-srv-archive-02'
      ) {
        if (edge.basis === 'observed' || edge.suspectedPath) {
          effect = 'severed';
          reason = 'Network isolation blocks host-originated and inbound operational traffic.';
        } else if (effect !== 'severed') {
          effect = 'weakened';
          reason = 'Inferred cross-host overlap requires manual inspection on peer endpoint.';
        }
        containedNodeIds.add(
          edge.source === 'ast-wks-fin-104' || edge.source === 'ast-srv-app-03' || edge.source === 'ast-srv-archive-02'
            ? edge.source
            : edge.target
        );
      }
      if (edge.stage === 'exfiltration' && edge.source === 'ast-cld-obj-stage') {
        if (effect !== 'severed') {
          effect = 'weakened';
          reason = 'Upstream staging halted, but data already in cloud bucket remains reachable externally.';
        }
      }
    }

    if (selected.has('privilege_removal')) {
      if (edge.stage === 'privilege_change') {
        effect = 'severed';
        reason = 'Unapproved DB-ReadAdmin directory assignment revoked.';
      } else if (edge.stage === 'data_access') {
        effect = effect === 'severed' ? 'severed' : 'weakened';
        reason =
          effect === 'severed'
            ? 'Blocked by combined containment and privilege revocation.'
            : 'Elevated database role revoked; existing connections require session termination.';
      } else if (edge.stage === 'maintenance' && edge.protocol === 'PGSQL') {
        effect = 'weakened';
        reason = 'Elevated backup role removed; verify ticket CHG-4821 before altering scheduled jobs.';
      }
    }

    if (effect === 'severed') {
      removedEdgeIds.add(edge.id);
    } else if (effect === 'weakened') {
      weakenedEdgeIds.add(edge.id);
    }

    affectedLinks.push({
      edgeId: edge.id,
      label: edge.label,
      sourceLabel: nodeLabelMap.get(edge.source) ?? edge.source,
      targetLabel: nodeLabelMap.get(edge.target) ?? edge.target,
      effect,
      reason,
      eventIds: edge.eventIds,
    });
  }

  const incidentEdges = incident.edges.filter((e) => Boolean(e.incidentId));
  const residualEdgeIds = incidentEdges
    .filter((e) => !removedEdgeIds.has(e.id))
    .map((e) => e.id);

  // Compute simulated residual risk deterministically from the remaining active attack surface
  const totalIncidentEdges = Math.max(1, incidentEdges.length);
  const severedRatio = removedEdgeIds.size / totalIncidentEdges;
  const weakenedRatio = weakenedEdgeIds.size / totalIncidentEdges;
  const attenuation = Math.max(0.18, 1 - severedRatio * 0.68 - weakenedRatio * 0.28);

  const hasExfilResidual = incidentEdges.some(
    (e) => e.stage === 'exfiltration' && !removedEdgeIds.has(e.id)
  );
  const hasPrivResidual = incidentEdges.some(
    (e) => e.stage === 'privilege_change' && !removedEdgeIds.has(e.id)
  );

  const simFactors = {
    mlAnomaly: originalRisk.factors.mlAnomaly * attenuation,
    chainProgression: originalRisk.factors.chainProgression * Math.max(0.12, 1 - severedRatio * 0.85),
    assetCriticality: originalRisk.factors.assetCriticality * (removedEdgeIds.size > 0 ? Math.max(0.35, attenuation + 0.08) : 1),
    ruleSeverity: originalRisk.factors.ruleSeverity * (hasExfilResidual ? Math.max(0.6, attenuation) : attenuation),
    privilege: selected.has('privilege_removal')
      ? originalRisk.factors.privilege * 0.24
      : hasPrivResidual
      ? originalRisk.factors.privilege
      : originalRisk.factors.privilege * 0.72,
    threatIntel: selected.has('session_revocation') && selected.has('endpoint_containment')
      ? originalRisk.factors.threatIntel * 0.35
      : originalRisk.factors.threatIntel * Math.max(0.45, attenuation),
  };

  const simulatedRisk = computeRiskBreakdown(
    simFactors,
    Math.max(0.45, originalRisk.confidence - 0.14), // confidence in hypothetical projection is slightly lower
    {
      mlAnomaly: 'Projected residual anomaly intensity after modeled link disruption.',
      chainProgression: `${removedEdgeIds.size} of ${incidentEdges.length} correlated incident link(s) severed in model.`,
      assetCriticality: 'Weighted by remaining reachable high-criticality infrastructure.',
      ruleSeverity: hasExfilResidual
        ? 'Residual egress path to external destination remains partially unmitigated.'
        : 'Peak active path severity reduced following modeled containment.',
      privilege: selected.has('privilege_removal')
        ? 'Reduced to baseline after simulated directory group removal.'
        : 'Elevated privileges remain active until explicitly revoked.',
      threatIntel: 'External indicator exposure recalculated against remaining active links.',
    }
  );

  const chosenDefs = MITIGATION_ACTIONS.filter((a) => selected.has(a.id));
  const assumptions = chosenDefs.length > 0
    ? chosenDefs.flatMap((a) => a.assumptions)
    : ['No defensive action selected; graph represents unchanged observed baseline.'];
  const limitations = chosenDefs.length > 0
    ? chosenDefs.flatMap((a) => a.limitations)
    : ['Baseline does not model automated downstream controls or analyst intervention.'];

  let residualExposureSummary =
    actionIds.length === 0
      ? 'Select one or more defensive actions to model how they disrupt correlated links and change residual exposure.'
      : residualEdgeIds.length === 0
      ? 'All correlated incident links are severed in this model, though prior data movement and inferred peer risk still require forensic review.'
      : `${residualEdgeIds.length} correlated link(s) remain active or partially weakened (${weakenedEdgeIds.size} weakened, ${
          residualEdgeIds.length - weakenedEdgeIds.size
        } unmitigated).`;

  if (incident.classification === 'authorized_maintenance' && actionIds.length > 0) {
    residualExposureSummary +=
      ' Note: This incident matches approved change ticket CHG-4821; applying destructive containment may interrupt scheduled backups.';
  }

  return {
    incidentId: incident.id,
    actionIds,
    originalRisk,
    simulatedRisk,
    removedEdgeIds: Array.from(removedEdgeIds),
    weakenedEdgeIds: Array.from(weakenedEdgeIds),
    containedNodeIds: Array.from(containedNodeIds),
    residualEdgeIds,
    residualExposureSummary,
    affectedLinks,
    assumptions,
    limitations,
    disclaimer:
      'Read-only simulation only. Modeling an action performs no real remediation, modifies no live systems, and does not guarantee prevention of intrusion or data loss.',
  };
}
