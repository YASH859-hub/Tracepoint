import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckSquare,
  Info,
  RotateCcw,
  ShieldCheck,
  Square,
} from 'lucide-react';
import { useTracepointStore } from '../store/useTracepointStore';
import { MITIGATION_ACTIONS } from '../services/simulationEngine';
import {
  computeEnterpriseTopologyLayout,
  type ComputedTopologyLayout,
} from '../services/layoutEngine';
import { TopologyCanvas } from '../components/graph/TopologyCanvas';
import { RiskScoreBadge } from '../components/common/RiskGauge';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/common/StateViews';
import { formatPercent, getSeverityStyle } from '../utils/formatters';

export function SimulatorPage() {
  const {
    loading,
    error,
    incidents,
    selectedIncidentId,
    selectedMitigations,
    simulationResult,
    simulationLoading,
    selectIncident,
    toggleMitigation,
    setMitigations,
    setInspectedEventId,
    loadInitialData,
  } = useTracepointStore();

  const [layout, setLayout] = useState<ComputedTopologyLayout | null>(null);

  const incident = useMemo(
    () => incidents.find((i) => i.id === selectedIncidentId) ?? incidents[0] ?? null,
    [incidents, selectedIncidentId]
  );

  useEffect(() => {
    if (!incident) return;
    let active = true;
    void computeEnterpriseTopologyLayout(incident.nodes, incident.edges).then((computed) => {
      if (active) setLayout(computed);
    });
    return () => {
      active = false;
    };
  }, [incident]);

  if (loading) return <LoadingSkeleton rows={7} label="Loading defensive simulator" />;
  if (error) return <ErrorState message={error} onRetry={() => void loadInitialData()} />;
  if (!incident) {
    return (
      <EmptyState
        title="No incident available"
        description="Load synthetic incident telemetry to run read-only defensive simulations."
        actionLabel="Reload dataset"
        onAction={() => void loadInitialData()}
      />
    );
  }

  const removedSet = new Set(simulationResult?.removedEdgeIds ?? []);
  const weakenedSet = new Set(simulationResult?.weakenedEdgeIds ?? []);
  const containedSet = new Set(simulationResult?.containedNodeIds ?? []);

  const delta = simulationResult
    ? simulationResult.simulatedRisk.score - simulationResult.originalRisk.score
    : 0;

  return (
    <div className="space-y-4">
      <div
        role="note"
        className="flex flex-wrap items-center gap-2.5 border border-[#FF4A0A]/50 bg-[#FF4A0A]/10 px-4 py-2.5 font-mono text-xs text-[#E9E9EC]"
      >
        <Info className="h-4 w-4 shrink-0 text-[#FF4A0A]" aria-hidden="true" />
        <span>
          <strong className="font-semibold text-[#FF4A0A]">Read-only what-if:</strong>{' '}
          {simulationResult?.disclaimer ??
            'Simulating actions performs no real remediation and does not guarantee prevention.'}
        </span>
      </div>

      <section className="border border-[#26262B] bg-[#111114] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#26262B] pb-3">
          <div>
            <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.04em] text-[#E9E9EC]">
              Select Defensive Actions
            </h2>
            <p className="mt-0.5 font-mono text-[11px] text-[#8E8E96]">
              Compare original attack paths and modeled post-action residual exposure side by side.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={incident.id}
              onChange={(e) => selectIncident(e.target.value)}
              aria-label="Select incident for simulation"
              className="max-w-[300px] border border-[#26262B] bg-[#08080A] px-2.5 py-1.5 font-mono text-xs text-[#E9E9EC]"
            >
              {incidents.map((inc) => (
                <option key={inc.id} value={inc.id}>
                  {inc.code} — {inc.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void setMitigations([])}
              disabled={selectedMitigations.length === 0}
              className="inline-flex items-center gap-1 border border-[#26262B] bg-[#0B0B0E] px-2.5 py-1.5 font-mono text-[10px] uppercase text-[#E9E9EC] hover:border-[#FF4A0A] disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-3 md:grid-cols-3">
          {MITIGATION_ACTIONS.map((action) => {
            const active = selectedMitigations.includes(action.id);
            return (
              <button
                key={action.id}
                type="button"
                aria-pressed={active}
                onClick={() => void toggleMitigation(action.id)}
                className={`flex h-full flex-col border p-3.5 text-left font-mono transition-colors ${
                  active
                    ? 'border-[#FF4A0A] bg-[#FF4A0A]/10'
                    : 'border-[#26262B] bg-[#0B0B0E] hover:border-[#383840]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold uppercase text-[#E9E9EC]">
                    {action.title}
                  </span>
                  {active ? (
                    <CheckSquare className="h-4 w-4 shrink-0 text-[#FF4A0A]" aria-hidden="true" />
                  ) : (
                    <Square className="h-4 w-4 shrink-0 text-[#8E8E96]" aria-hidden="true" />
                  )}
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-[#8E8E96]">
                  {action.description}
                </p>
                <div className="mt-auto pt-2.5 text-[10px] text-[#E9E9EC]">
                  <span className="text-[#8E8E96]">Impact:</span> {action.operationalImpact}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {simulationResult && (
        <section className="grid grid-cols-1 gap-3 border border-[#26262B] bg-[#111114] p-4 md:grid-cols-12 md:items-center">
          <div className="md:col-span-3">
            <div className="font-mono text-[10px] uppercase text-[#8E8E96]">Original Risk</div>
            <div className="mt-1">
              <RiskScoreBadge breakdown={simulationResult.originalRisk} compact />
            </div>
          </div>

          <div className="hidden justify-center md:col-span-1 md:flex">
            <ArrowRight className="h-4 w-4 text-[#8E8E96]" aria-hidden="true" />
          </div>

          <div className="md:col-span-3">
            <div className="font-mono text-[10px] uppercase text-[#8E8E96]">Residual Exposure</div>
            <div className="mt-1 flex items-center gap-2">
              <RiskScoreBadge breakdown={simulationResult.simulatedRisk} compact />
              {delta < 0 && (
                <span className="font-mono text-xs font-semibold tabular-nums text-[#4ADE80]">
                  ({delta})
                </span>
              )}
            </div>
          </div>

          <div className="border-t border-[#26262B] pt-3 font-mono md:col-span-5 md:border-l md:border-t-0 md:pl-4 md:pt-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#E9E9EC]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#4ADE80]" aria-hidden="true" />
              {simulationLoading ? 'Recalculating...' : 'Residual Summary'}
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#8E8E96]">
              {simulationResult.residualExposureSummary}
            </p>
            <div className="mt-1.5 text-[10px] text-[#8E8E96]">
              {removedSet.size} severed · {weakenedSet.size} weakened ·{' '}
              {simulationResult.residualEdgeIds.length - weakenedSet.size} unmitigated ·
              Conf {formatPercent(simulationResult.simulatedRisk.confidence)}
            </div>
          </div>
        </section>
      )}

      {layout ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <section className="space-y-2">
            <div className="flex items-center justify-between font-mono text-[11px]">
              <h3 className="font-semibold uppercase text-[#E9E9EC]">
                Original Graph ({incident.code})
              </h3>
              <span className="text-[10px] text-[#8E8E96]">Baseline</span>
            </div>
            <TopologyCanvas
              incident={incident}
              layout={layout}
              showMiniMap={false}
              showLegend={true}
              compact
              heightClass="h-[370px]"
              ariaLabel="Original unmodified topology graph"
            />
          </section>

          <section className="space-y-2">
            <div className="flex items-center justify-between font-mono text-[11px]">
              <h3 className="font-semibold uppercase text-[#FF4A0A]">
                Simulated Graph ({selectedMitigations.length} selected)
              </h3>
              <span
                className={`text-[10px] ${
                  simulationResult
                    ? getSeverityStyle(simulationResult.simulatedRisk.band).textClass
                    : 'text-[#8E8E96]'
                }`}
              >
                {simulationResult
                  ? `Residual ${simulationResult.simulatedRisk.score}/100`
                  : ''}
              </span>
            </div>
            <TopologyCanvas
              incident={incident}
              layout={layout}
              removedEdgeIds={removedSet}
              weakenedEdgeIds={weakenedSet}
              containedNodeIds={containedSet}
              showMiniMap={false}
              showLegend={true}
              compact
              heightClass="h-[370px]"
              ariaLabel="Simulated post-action topology graph"
            />
          </section>
        </div>
      ) : (
        <LoadingSkeleton rows={5} label="Preparing side-by-side graphs" />
      )}

      {simulationResult && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <section className="border border-[#26262B] bg-[#111114] xl:col-span-7">
            <div className="flex items-center justify-between border-b border-[#26262B] px-4 py-3 font-mono">
              <h3 className="text-xs font-semibold uppercase text-[#E9E9EC]">
                Affected Links ({simulationResult.affectedLinks.length})
              </h3>
              <span className="text-[10px] text-[#8E8E96]">Evidence IDs clickable</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-[#26262B] bg-[#0B0B0E] text-[10px] uppercase text-[#8E8E96]">
                    <th className="px-4 py-2">Link</th>
                    <th className="px-3 py-2">State</th>
                    <th className="px-3 py-2">Rationale</th>
                    <th className="px-4 py-2 text-right">Events</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#26262B]">
                  {simulationResult.affectedLinks.map((lnk) => {
                    const col =
                      lnk.effect === 'severed'
                        ? 'text-[#4ADE80]'
                        : lnk.effect === 'weakened'
                        ? 'text-[#FF4A0A]'
                        : 'text-[#FF1F3D]';
                    return (
                      <tr key={lnk.edgeId} className="hover:bg-[#17171C]">
                        <td className="whitespace-nowrap px-4 py-2.5">
                          <div className="text-[#E9E9EC]">{lnk.label}</div>
                          <div className="text-[10px] text-[#8E8E96]">
                            {lnk.sourceLabel} → {lnk.targetLabel}
                          </div>
                        </td>
                        <td className={`whitespace-nowrap px-3 py-2.5 text-[10px] uppercase font-semibold ${col}`}>
                          {lnk.effect}
                        </td>
                        <td className="px-3 py-2.5 text-[11px] text-[#8E8E96]">{lnk.reason}</td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1">
                            {lnk.eventIds.slice(0, 2).map((evId) => (
                              <button
                                key={evId}
                                type="button"
                                onClick={() => setInspectedEventId(evId)}
                                className="text-[10px] text-[#FF4A0A] underline decoration-[#FF4A0A]/40 underline-offset-2 hover:text-[#E9E9EC]"
                              >
                                {evId}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="flex flex-col gap-4 xl:col-span-5">
            <div className="border border-[#26262B] bg-[#111114] p-4 font-mono">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase text-[#E9E9EC]">
                <Info className="h-3.5 w-3.5 text-[#FF4A0A]" aria-hidden="true" />
                Assumptions
              </h3>
              <ul className="mt-2.5 space-y-2 text-[11px] leading-relaxed text-[#8E8E96]">
                {simulationResult.assumptions.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-[#E9E9EC]">0{i + 1}.</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border border-[#26262B] bg-[#111114] p-4 font-mono">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase text-[#E9E9EC]">
                <AlertTriangle className="h-3.5 w-3.5 text-[#FF4A0A]" aria-hidden="true" />
                Limitations
              </h3>
              <ul className="mt-2.5 space-y-2 text-[11px] leading-relaxed text-[#8E8E96]">
                {simulationResult.limitations.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-[#E9E9EC]">0{i + 1}.</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 border-t border-[#26262B] pt-2.5 text-[10px] leading-relaxed text-[#8E8E96]">
                {simulationResult.disclaimer}
              </p>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
