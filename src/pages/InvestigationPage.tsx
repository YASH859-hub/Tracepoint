import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Search } from 'lucide-react';
import { useTracepointStore } from '../store/useTracepointStore';
import {
  computeEnterpriseTopologyLayout,
  type ComputedTopologyLayout,
} from '../services/layoutEngine';
import { computeIncidentRiskAtTime } from '../services/riskEngine';
import { TopologyCanvas } from '../components/graph/TopologyCanvas';
import { EvidenceDrawer } from '../components/graph/EvidenceDrawer';
import { TimeMachine } from '../components/graph/TimeMachine';
import { RiskBreakdownCard } from '../components/common/RiskGauge';
import { ActionButton } from '../components/common/ActionButton';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/common/StateViews';

/**
 * Attack Paths Showpiece (/console/attack-paths)
 * - Auto-spreads hop by hop in event order on load (respects reduced motion)
 * - Spacebar play/pause shortcut
 * - "Show attack path only" toggle
 * - Clicked node/edge opens evidence drawer
 */
export function InvestigationPage() {
  const navigate = useNavigate();
  const autoPlayedRef = useRef(false);

  const {
    loading,
    error,
    incidents,
    events,
    assets,
    selectedIncidentId,
    timeMachineIndex,
    timeMachinePlaying,
    timeMachineSpeed,
    selectedGraphItem,
    selectIncident,
    setTimeMachineIndex,
    setTimeMachinePlaying,
    setTimeMachineSpeed,
    setSelectedGraphItem,
    setInspectedEventId,
    loadInitialData,
  } = useTracepointStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [showAttackOnly, setShowAttackOnly] = useState(false);
  const [layout, setLayout] = useState<ComputedTopologyLayout | null>(null);

  const incident = useMemo(
    () => incidents.find((i) => i.id === selectedIncidentId) ?? incidents[0] ?? null,
    [incidents, selectedIncidentId]
  );

  // Compute deterministic fixed layout ONCE per incident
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

  const timelineEvents = useMemo(() => {
    if (!incident) return [];
    const idSet = new Set(incident.eventIds);
    return events
      .filter((e) => idSet.has(e.id))
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  }, [incident, events]);

  // Auto-spread hop by hop in event order on first load (unless reduced motion)
  useEffect(() => {
    if (!incident || !layout || timelineEvents.length === 0 || autoPlayedRef.current) return;
    autoPlayedRef.current = true;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setTimeMachineIndex(timelineEvents.length - 1);
      setTimeMachinePlaying(false);
    } else {
      setTimeMachineIndex(0);
      setTimeMachinePlaying(true);
    }
  }, [incident, layout, timelineEvents.length, setTimeMachineIndex, setTimeMachinePlaying]);

  // Spacebar toggles play/pause while on Attack Paths
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';
      if (inInput) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (timeMachineIndex >= timelineEvents.length - 1 && !timeMachinePlaying) {
          setTimeMachineIndex(0);
        }
        setTimeMachinePlaying(!timeMachinePlaying);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [timeMachineIndex, timeMachinePlaying, timelineEvents.length, setTimeMachineIndex, setTimeMachinePlaying]);

  const assetCritMap = useMemo(
    () => new Map(assets.map((a) => [a.id, a.criticality])),
    [assets]
  );

  const clampedIdx = Math.min(Math.max(0, timelineEvents.length - 1), Math.max(0, timeMachineIndex));
  const cutoffTimestamp = timelineEvents[clampedIdx]?.timestamp;

  const currentRisk = useMemo(() => {
    if (!incident) return null;
    return computeIncidentRiskAtTime(
      incident,
      events,
      assetCritMap,
      cutoffTimestamp ?? '9999-12-31T23:59:59Z'
    );
  }, [incident, events, assetCritMap, cutoffTimestamp]);

  if (loading) return <LoadingSkeleton rows={8} label="Building Attack Paths topology" />;
  if (error) return <ErrorState message={error} onRetry={() => void loadInitialData()} />;
  if (!incident) {
    return (
      <EmptyState
        title="No incident selected"
        description="Select an incident from the Command Center to trace its attack path."
        actionLabel="Command Center"
        onAction={() => navigate('/console')}
      />
    );
  }

  const selectedNode =
    selectedGraphItem?.type === 'node'
      ? incident.nodes.find((n) => n.id === selectedGraphItem.id) ?? null
      : null;
  const selectedEdge =
    selectedGraphItem?.type === 'edge'
      ? incident.edges.find((e) => e.id === selectedGraphItem.id) ?? null
      : null;
  const edgeSrcNode = selectedEdge
    ? incident.nodes.find((n) => n.id === selectedEdge.source)
    : undefined;
  const edgeDstNode = selectedEdge
    ? incident.nodes.find((n) => n.id === selectedEdge.target)
    : undefined;

  return (
    <div className="space-y-3.5">
      {/* Compact Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border border-[#26262B] bg-[#111114] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={incident.id}
            onChange={(e) => {
              selectIncident(e.target.value);
              setTimeMachinePlaying(true);
            }}
            aria-label="Select incident"
            className="max-w-[330px] border border-[#26262B] bg-[#08080A] px-2.5 py-1.5 font-mono text-xs text-[#E9E9EC]"
          >
            {incidents.map((inc) => (
              <option key={inc.id} value={inc.id}>
                {inc.code} — {inc.title}
              </option>
            ))}
          </select>

          <div className="relative w-[190px]">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E8E96]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Find host or IP..."
              aria-label="Search Attack Paths"
              className="w-full border border-[#26262B] bg-[#08080A] py-1.5 pl-8 pr-2 font-mono text-xs text-[#E9E9EC] placeholder-[#8E8E96]"
            />
          </div>

          <button
            type="button"
            aria-pressed={showAttackOnly}
            onClick={() => setShowAttackOnly((v) => !v)}
            className={`inline-flex h-8 items-center gap-1.5 border px-3 font-mono text-[10px] uppercase tracking-[0.04em] whitespace-nowrap transition-colors ${
              showAttackOnly
                ? 'border-[#FF1F3D] bg-[#FF1F3D]/15 text-[#FF1F3D]'
                : 'border-[#26262B] bg-[#08080A] text-[#E9E9EC] hover:border-[#FF4A0A]'
            }`}
          >
            {showAttackOnly ? (
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <EyeOff className="h-3.5 w-3.5 text-[#8E8E96]" aria-hidden="true" />
            )}
            Show attack path only
          </button>
        </div>

        <ActionButton
          size="sm"
          variant="ghost"
          onClick={() => navigate('/console/simulator')}
        >
          Simulate Defense
        </ActionButton>
      </div>

      {/* Full-width Showpiece Topology Canvas */}
      {layout ? (
        <TopologyCanvas
          incident={incident}
          layout={layout}
          cutoffTimestamp={cutoffTimestamp}
          searchQuery={searchQuery}
          showAttackOnly={showAttackOnly}
          selectedNodeId={selectedNode?.id ?? null}
          selectedEdgeId={selectedEdge?.id ?? null}
          onSelectNode={(id) => setSelectedGraphItem({ type: 'node', id })}
          onSelectEdge={(id) => setSelectedGraphItem({ type: 'edge', id })}
          onPaneClick={() => setSelectedGraphItem(null)}
          heightClass="h-[510px]"
          ariaLabel={`Attack Paths topology for ${incident.code}`}
        />
      ) : (
        <LoadingSkeleton rows={6} label="Computing topology layout" />
      )}

      {/* Hop-by-hop replay controls */}
      {currentRisk && (
        <TimeMachine
          timelineEvents={timelineEvents}
          stages={incident.stages}
          currentIndex={clampedIdx}
          playing={timeMachinePlaying}
          speed={timeMachineSpeed}
          currentRisk={currentRisk}
          onIndexChange={(idx) => setTimeMachineIndex(idx)}
          onTogglePlay={() => setTimeMachinePlaying(!timeMachinePlaying)}
          onSpeedChange={(spd) => setTimeMachineSpeed(spd)}
        />
      )}

      {/* Evidence Summary & Risk Breakdown */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-5">
          {currentRisk && (
            <RiskBreakdownCard
              breakdown={currentRisk}
              title={`Dynamic Risk (${incident.code})`}
            />
          )}
        </div>
        <section className="border border-[#26262B] bg-[#111114] p-4 xl:col-span-7">
          <div className="mb-2.5 flex items-center justify-between border-b border-[#26262B] pb-2">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.04em] text-[#E9E9EC]">
              Evidence-Backed Chain Summary
            </h2>
            <span className="font-mono text-[10px] text-[#8E8E96]">Click IDs for raw JSON</span>
          </div>
          {incident.changeTicketRef && (
            <div className="mb-3 border border-[#4ADE80]/40 bg-[#4ADE80]/10 px-3 py-2 font-mono text-[11px] text-[#4ADE80]">
              Approved change ticket {incident.changeTicketRef} matches this after-hours workflow.
            </div>
          )}
          <ul className="space-y-2.5 font-mono text-[11px] leading-relaxed text-[#E9E9EC]">
            {incident.summarySentences.map((s) => (
              <li key={s.id} className="border-b border-[#26262B]/70 pb-2 last:border-b-0 last:pb-0">
                <div className="flex items-start justify-between gap-2">
                  <span>{s.text}</span>
                  <span
                    className={`shrink-0 text-[10px] uppercase ${
                      s.basis === 'observed' ? 'text-[#FF1F3D]' : 'text-[#FF4A0A]'
                    }`}
                  >
                    {s.basis === 'observed' ? 'Observed' : 'Inferred'}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {s.eventIds.map((evId) => (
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
              </li>
            ))}
          </ul>
        </section>
      </div>

      <EvidenceDrawer
        node={selectedNode}
        edge={selectedEdge}
        sourceNode={edgeSrcNode}
        targetNode={edgeDstNode}
        allEvents={events}
        onClose={() => setSelectedGraphItem(null)}
        onInspectEvent={(evId) => setInspectedEventId(evId)}
      />
    </div>
  );
}
