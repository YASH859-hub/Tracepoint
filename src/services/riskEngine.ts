import type {
  EdgeBasis,
  GraphEdge,
  Incident,
  RiskContribution,
  RiskFactors,
  RiskScoreBreakdown,
  SecurityEvent,
  Severity,
} from '../types/security';

/**
 * Initial assumption weights summing to 100 points.
 * Factors are normalized in [0, 1].
 * NOTE: Weights are initial prototype assumptions and must be tuned against historical SOC feedback.
 */
export const RISK_WEIGHTS: Record<keyof RiskFactors, number> = {
  mlAnomaly: 25,
  chainProgression: 25,
  assetCriticality: 20,
  ruleSeverity: 15,
  privilege: 10,
  threatIntel: 5,
};

export const RISK_FORMULA_LABEL =
  '25*mlAnomaly + 25*chainProgression + 20*assetCriticality + 15*ruleSeverity + 10*privilege + 5*threatIntel';

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function getRiskBand(score: number): {
  band: Severity;
  bandLabel: 'Low' | 'Medium' | 'High' | 'Critical';
} {
  const s = Math.round(Math.max(0, Math.min(100, score)));
  if (s >= 80) return { band: 'critical', bandLabel: 'Critical' };
  if (s >= 50) return { band: 'high', bandLabel: 'High' };
  if (s >= 25) return { band: 'medium', bandLabel: 'Medium' };
  return { band: 'low', bandLabel: 'Low' };
}

export function severityToNumber(sev: Severity): number {
  switch (sev) {
    case 'critical':
      return 1.0;
    case 'high':
      return 0.78;
    case 'medium':
      return 0.5;
    case 'low':
      return 0.22;
  }
}

export function computeRiskBreakdown(
  factorsInput: RiskFactors,
  confidence: number,
  rationales?: Partial<Record<keyof RiskFactors, string>>
): RiskScoreBreakdown {
  const factors: RiskFactors = {
    mlAnomaly: clamp01(factorsInput.mlAnomaly),
    chainProgression: clamp01(factorsInput.chainProgression),
    assetCriticality: clamp01(factorsInput.assetCriticality),
    ruleSeverity: clamp01(factorsInput.ruleSeverity),
    privilege: clamp01(factorsInput.privilege),
    threatIntel: clamp01(factorsInput.threatIntel),
  };

  const entries: Array<{
    factor: keyof RiskFactors;
    label: string;
    isSimulatedMl?: boolean;
    defaultRationale: string;
  }> = [
    {
      factor: 'mlAnomaly',
      label: 'ML Anomaly (Simulated)',
      isSimulatedMl: true,
      defaultRationale: 'Mock behavioral anomaly score generated locally for prototype testing.',
    },
    {
      factor: 'chainProgression',
      label: 'Chain Progression',
      defaultRationale: 'Proportion of correlated multi-stage tactics observed in the incident graph.',
    },
    {
      factor: 'assetCriticality',
      label: 'Asset Criticality',
      defaultRationale: 'Highest business sensitivity rating among affected endpoints and data stores.',
    },
    {
      factor: 'ruleSeverity',
      label: 'Rule Severity',
      defaultRationale: 'Peak deterministic detection rule severity triggered by correlated events.',
    },
    {
      factor: 'privilege',
      label: 'Privilege Level',
      defaultRationale: 'Effective identity privileges involved across observed authentication sessions.',
    },
    {
      factor: 'threatIntel',
      label: 'Threat Intel Match',
      defaultRationale: 'Synthetic external indicator overlap for documentation IP ranges.',
    },
  ];

  const contributions: RiskContribution[] = entries.map((item) => {
    const weight = RISK_WEIGHTS[item.factor];
    const rawValue = factors[item.factor];
    const weightedPoints = Math.round(rawValue * weight * 10) / 10;
    return {
      factor: item.factor,
      label: item.label,
      weight,
      rawValue,
      weightedPoints,
      isSimulatedMl: item.isSimulatedMl,
      rationale: rationales?.[item.factor] ?? item.defaultRationale,
    };
  });

  const rawTotal = contributions.reduce((sum, c) => sum + c.weightedPoints, 0);
  const score = Math.round(Math.max(0, Math.min(100, rawTotal)));
  const { band, bandLabel } = getRiskBand(score);

  return {
    score,
    band,
    bandLabel,
    confidence: clamp01(confidence),
    factors,
    contributions,
    formulaNote: 'Weights are initial prototype assumptions and are not calibrated production thresholds.',
  };
}

/**
 * Recompute an incident's risk score dynamically from all events visible up to `cutoffTimestamp`.
 * Powers the Attack Time Machine so graph, timeline, and risk score evolve strictly from event timestamps.
 */
export function computeIncidentRiskAtTime(
  incident: Incident,
  allEvents: SecurityEvent[],
  assetCriticalityMap: Map<string, number>,
  cutoffTimestamp: string
): RiskScoreBreakdown {
  const incidentEventSet = new Set(incident.eventIds);
  const visibleEvents = allEvents.filter(
    (e) => incidentEventSet.has(e.id) && e.timestamp <= cutoffTimestamp
  );

  if (visibleEvents.length === 0) {
    return computeRiskBreakdown(
      {
        mlAnomaly: 0,
        chainProgression: 0,
        assetCriticality: 0,
        ruleSeverity: 0,
        privilege: 0,
        threatIntel: 0,
      },
      0,
      {
        mlAnomaly: 'No incident events recorded before this timestamp.',
        chainProgression: 'No attack stages observed yet.',
      }
    );
  }

  // Distinct stages visible up to cutoff
  const visibleStages = new Set(
    visibleEvents.map((e) => e.stage).filter((s): s is NonNullable<typeof s> => Boolean(s))
  );

  const totalStages = Math.max(1, incident.stages.length);
  const chainProgression =
    incident.classification === 'authorized_maintenance'
      ? Math.min(0.42, (visibleStages.size / totalStages) * 0.42)
      : incident.classification === 'operational_anomaly'
      ? Math.min(0.24, (visibleStages.size / totalStages) * 0.24)
      : clamp01(visibleStages.size / totalStages);

  const mlAnomaly = visibleEvents.reduce((max, e) => Math.max(max, e.mlAnomalyScore), 0);
  const ruleEvents = visibleEvents.filter((e) => e.detectionMethod === 'Rule');
  const maxRuleSeverity =
    ruleEvents.length > 0
      ? ruleEvents.reduce((max, e) => Math.max(max, severityToNumber(e.severity)), 0)
      : visibleEvents.reduce((max, e) => Math.max(max, severityToNumber(e.severity) * 0.65), 0);

  let maxCriticality = 0;
  for (const e of visibleEvents) {
    if (e.srcAssetId) {
      maxCriticality = Math.max(maxCriticality, assetCriticalityMap.get(e.srcAssetId) ?? 0.2);
    }
    if (e.dstAssetId) {
      maxCriticality = Math.max(maxCriticality, assetCriticalityMap.get(e.dstAssetId) ?? 0.2);
    }
  }

  const privilege = visibleEvents.reduce((max, e) => Math.max(max, e.privilegeFactor), 0);
  const threatIntel = visibleEvents.reduce((max, e) => Math.max(max, e.threatIntelMatch), 0);

  // Separate confidence calculation: weighted average of event confidence boosted slightly by observed basis ratio
  const avgConfidence =
    visibleEvents.reduce((sum, e) => sum + e.confidence, 0) / visibleEvents.length;
  const visibleEdges = incident.edges.filter((edge) => edge.firstSeen <= cutoffTimestamp);
  const observedRatio =
    visibleEdges.length > 0
      ? visibleEdges.filter((edge) => edge.basis === 'observed').length / visibleEdges.length
      : 0.7;
  const confidence = clamp01(avgConfidence * 0.75 + observedRatio * 0.25);

  return computeRiskBreakdown(
    {
      mlAnomaly,
      chainProgression,
      assetCriticality: maxCriticality,
      ruleSeverity: maxRuleSeverity,
      privilege,
      threatIntel,
    },
    confidence,
    {
      mlAnomaly: `Peak simulated ML anomaly score across ${visibleEvents.length} events up to selected timestamp.`,
      chainProgression: `${visibleStages.size} of ${totalStages} correlated stage(s) observed by this timestamp.`,
      assetCriticality: `Peak criticality (${Math.round(maxCriticality * 100)}%) across assets active so far.`,
      ruleSeverity:
        ruleEvents.length > 0
          ? `Highest deterministic rule severity from ${ruleEvents.length} rule-triggered event(s).`
          : 'No deterministic rules triggered yet; scaled by ML event severity.',
      privilege: `Peak effective session privilege factor (${Math.round(privilege * 100)}%).`,
      threatIntel: `Synthetic external indicator overlap across documentation IP events.`,
    }
  );
}

/**
 * Compute full-incident risk score from the incident's full event set (never hardcoded).
 */
export function computeFullIncidentRisk(
  incident: Incident,
  allEvents: SecurityEvent[],
  assetCriticalityMap: Map<string, number>
): RiskScoreBreakdown {
  return computeIncidentRiskAtTime(incident, allEvents, assetCriticalityMap, '9999-12-31T23:59:59Z');
}

export function describeEdgeConfidence(basis: EdgeBasis, confidence: number): string {
  const pct = Math.round(confidence * 100);
  if (basis === 'observed') {
    return `Observed directly in telemetry (${pct}% correlation confidence)`;
  }
  return `Inferred from temporal and identity overlap (${pct}% inference confidence)`;
}

export function computeEdgeScoreImpact(edge: GraphEdge, totalEdges: number): number {
  if (totalEdges <= 0) return 0;
  return edge.scoreEffect;
}
