import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { EChartsOption } from 'echarts';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  MessageSquarePlus,
  RefreshCw,
  Server,
  ShieldAlert,
  WifiOff,
} from 'lucide-react';
import { ANALYST_ROSTER, useTracepointStore } from '../store/useTracepointStore';
import { computeFullIncidentRisk } from '../services/riskEngine';
import { EChartBox } from '../components/common/EChartBox';
import { AnimatedNumber } from '../components/common/AnimatedNumber';
import { ActionButton } from '../components/common/ActionButton';
import { RiskScoreBadge } from '../components/common/RiskGauge';
import { DetectionBadge, SeverityIndicator } from '../components/common/SeverityIndicator';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/common/StateViews';
import {
  formatPercent,
  formatRelativeAge,
  formatUtcShort,
  getAlertStatusLabel,
} from '../utils/formatters';
import type { AlertStatus } from '../types/security';

const STATUS_OPTIONS: AlertStatus[] = [
  'open',
  'triaging',
  'escalated',
  'acknowledged',
  'benign',
  'resolved',
];

export function CommandCenterPage() {
  const navigate = useNavigate();
  const {
    loading,
    error,
    incidents,
    alerts,
    events,
    assets,
    dataSources,
    generatedAt,
    caseNotes,
    selectedIncidentId,
    loadInitialData,
    selectIncident,
    setInspectedEventId,
    updateAlertStatus,
    assignAlert,
    addCaseNote,
  } = useTracepointStore();

  const [noteDraft, setNoteDraft] = useState('');
  const [queueFilter, setQueueFilter] = useState<'all' | 'active' | 'escalated'>('all');

  const assetCritMap = useMemo(
    () => new Map(assets.map((a) => [a.id, a.criticality])),
    [assets]
  );

  const rankedIncidents = useMemo(() => {
    return incidents
      .map((incident) => ({
        incident,
        risk: computeFullIncidentRisk(incident, events, assetCritMap),
      }))
      .sort((a, b) => b.risk.score - a.risk.score);
  }, [incidents, events, assetCritMap]);

  const filteredAlerts = useMemo(() => {
    return alerts.filter((a) => {
      if (queueFilter === 'active') return a.status !== 'benign' && a.status !== 'resolved';
      if (queueFilter === 'escalated') return a.status === 'escalated';
      return true;
    });
  }, [alerts, queueFilter]);

  const activeNotes = useMemo(
    () => caseNotes.filter((n) => n.targetId === selectedIncidentId),
    [caseNotes, selectedIncidentId]
  );

  // Alert trend chart
  const trendOption = useMemo<EChartsOption>(() => {
    const buckets = new Map<string, { normal: number; alert: number }>();
    const sorted = [...events].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    for (const ev of sorted) {
      const d = new Date(ev.timestamp);
      const mins = d.getUTCMinutes() < 30 ? '00' : '30';
      const label = `${String(d.getUTCHours()).padStart(2, '0')}:${mins}`;
      const entry = buckets.get(label) ?? { normal: 0, alert: 0 };
      if (ev.severity === 'low' && !ev.incidentId) {
        entry.normal += 1;
      } else {
        entry.alert += 1;
      }
      buckets.set(label, entry);
    }

    const labels = Array.from(buckets.keys());
    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#0B0B0E',
        borderColor: '#26262B',
        textStyle: { color: '#E9E9EC', fontSize: 11, fontFamily: 'JetBrains Mono' },
      },
      legend: {
        right: 2,
        top: 0,
        itemWidth: 10,
        itemHeight: 8,
        textStyle: { color: '#8E8E96', fontSize: 10, fontFamily: 'JetBrains Mono' },
      },
      grid: { left: 32, right: 10, top: 26, bottom: 24 },
      xAxis: {
        type: 'category',
        data: labels,
        axisLine: { lineStyle: { color: '#26262B' } },
        axisLabel: { color: '#8E8E96', fontSize: 9, fontFamily: 'JetBrains Mono' },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: '#18181D' } },
        axisLabel: { color: '#8E8E96', fontSize: 9, fontFamily: 'JetBrains Mono' },
      },
      series: [
        {
          name: 'Baseline',
          type: 'bar',
          stack: 'total',
          data: labels.map((l) => buckets.get(l)?.normal ?? 0),
          itemStyle: { color: '#26262B' },
          barMaxWidth: 16,
        },
        {
          name: 'Correlated',
          type: 'bar',
          stack: 'total',
          data: labels.map((l) => buckets.get(l)?.alert ?? 0),
          itemStyle: { color: '#FF1F3D' },
          barMaxWidth: 16,
        },
      ],
    };
  }, [events]);

  const severityOption = useMemo<EChartsOption>(() => {
    const counts = { critical: 0, high: 0, medium: 0, low: 0 };
    for (const al of alerts) counts[al.severity] += 1;
    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: '#0B0B0E',
        borderColor: '#26262B',
        textStyle: { color: '#E9E9EC', fontSize: 11, fontFamily: 'JetBrains Mono' },
      },
      grid: { left: 68, right: 24, top: 8, bottom: 18 },
      xAxis: {
        type: 'value',
        minInterval: 1,
        splitLine: { lineStyle: { color: '#18181D' } },
        axisLabel: { color: '#8E8E96', fontSize: 9, fontFamily: 'JetBrains Mono' },
      },
      yAxis: {
        type: 'category',
        data: ['Low', 'Medium', 'High', 'Critical'],
        axisLine: { lineStyle: { color: '#26262B' } },
        axisLabel: { color: '#E9E9EC', fontSize: 10, fontFamily: 'JetBrains Mono' },
      },
      series: [
        {
          type: 'bar',
          barWidth: 13,
          label: {
            show: true,
            position: 'right',
            color: '#E9E9EC',
            fontFamily: 'JetBrains Mono',
            fontSize: 10,
          },
          data: [
            { value: counts.low, itemStyle: { color: '#52525B' } },
            { value: counts.medium, itemStyle: { color: '#E9E9EC' } },
            { value: counts.high, itemStyle: { color: '#FF4A0A' } },
            { value: counts.critical, itemStyle: { color: '#FF1F3D' } },
          ],
        },
      ],
    };
  }, [alerts]);

  if (loading) {
    return (
      <div className="space-y-4">
        <LoadingSkeleton rows={5} label="Loading Command Center" />
        <LoadingSkeleton rows={4} label="Loading alert queue" />
      </div>
    );
  }
  if (error) return <ErrorState message={error} onRetry={() => void loadInitialData()} />;
  if (incidents.length === 0) {
    return (
      <EmptyState
        title="No open incidents"
        description="Synthetic dataset loaded with zero active correlated incidents."
        actionLabel="Reload telemetry"
        onAction={() => void loadInitialData()}
      />
    );
  }

  const openAlerts = alerts.filter((a) => a.status !== 'resolved' && a.status !== 'benign').length;
  const escalatedCount = alerts.filter((a) => a.status === 'escalated').length;
  const healthySources = dataSources.filter((s) => s.status === 'healthy').length;
  const primaryIncident = rankedIncidents[0];

  const handleNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteDraft.trim() || !selectedIncidentId) return;
    addCaseNote('incident', selectedIncidentId, noteDraft);
    setNoteDraft('');
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-[11px] text-[#8E8E96]">
          Analyst workspace · {events.length} synthetic events · {dataSources.length} telemetry feeds
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadInitialData()}
            className="inline-flex h-8 items-center gap-1.5 border border-[#26262B] bg-[#111114] px-3 font-mono text-[11px] text-[#E9E9EC] hover:border-[#FF4A0A]"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#FF4A0A]" aria-hidden="true" />
            Refresh
          </button>
          <ActionButton
            size="sm"
            variant="primary"
            onClick={() => navigate('/console/attack-paths')}
          >
            Attack Paths
          </ActionButton>
        </div>
      </div>

      {/* KPI Strip with Doto Animated Numbers */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Posture counters">
        <div className="border border-[#26262B] bg-[#111114] px-4 py-3">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#8E8E96]">
            <span>Open Incidents</span>
            <ShieldAlert className="h-3.5 w-3.5 text-[#FF1F3D]" aria-hidden="true" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <AnimatedNumber value={incidents.length} className="font-doto text-3xl font-bold text-[#E9E9EC]" />
            <span className="font-mono text-[10px] text-[#FF1F3D]">
              {rankedIncidents.filter((r) => r.risk.band === 'critical').length} crit
            </span>
          </div>
        </div>

        <div className="border border-[#26262B] bg-[#111114] px-4 py-3">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#8E8E96]">
            <span>Active Alerts</span>
            <AlertTriangle className="h-3.5 w-3.5 text-[#FF4A0A]" aria-hidden="true" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <AnimatedNumber value={openAlerts} className="font-doto text-3xl font-bold text-[#E9E9EC]" />
            <span className="font-mono text-[10px] text-[#FF1F3D]">
              {escalatedCount} escalated
            </span>
          </div>
        </div>

        <div className="border border-[#26262B] bg-[#111114] px-4 py-3">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#8E8E96]">
            <span>Tracked Assets</span>
            <Server className="h-3.5 w-3.5 text-[#E9E9EC]" aria-hidden="true" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <AnimatedNumber value={assets.length} className="font-doto text-3xl font-bold text-[#E9E9EC]" />
            <span className="font-mono text-[10px] text-[#8E8E96]">6 zones</span>
          </div>
        </div>

        <div className="border border-[#26262B] bg-[#111114] px-4 py-3">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#8E8E96]">
            <span>Data Sources</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-[#4ADE80]" aria-hidden="true" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-doto text-3xl font-bold text-[#E9E9EC]">
              <AnimatedNumber value={healthySources} />/{dataSources.length}
            </span>
            <span className="font-mono text-[10px] text-[#FF4A0A]">
              {dataSources.length - healthySources} lag
            </span>
          </div>
        </div>
      </section>

      {/* Main Split: Ranked Incidents + Charts */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <section className="flex flex-col border border-[#26262B] bg-[#111114] xl:col-span-7">
          <div className="flex items-center justify-between border-b border-[#26262B] px-4 py-3">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.04em] text-[#E9E9EC]">
              Open Incidents Ranked by Risk
            </h2>
            <span className="font-mono text-[10px] text-[#8E8E96]">
              Initial assumptions · Conf separate
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-[#26262B] bg-[#0B0B0E] text-[10px] uppercase text-[#8E8E96]">
                  <th className="px-4 py-2">Incident</th>
                  <th className="px-3 py-2">Risk</th>
                  <th className="px-3 py-2 text-right">Conf</th>
                  <th className="px-4 py-2 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#26262B]">
                {rankedIncidents.map(({ incident, risk }) => (
                  <tr key={incident.id} className="hover:bg-[#17171C]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 text-[10px]">
                        <span className="text-[#FF4A0A]">{incident.code}</span>
                        {incident.changeTicketRef && (
                          <span className="text-[#4ADE80]">· {incident.changeTicketRef} approved</span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-[#E9E9EC]">{incident.title}</div>
                    </td>
                    <td className="px-3 py-3">
                      <RiskScoreBadge breakdown={risk} showConfidence={false} compact />
                    </td>
                    <td className="px-3 py-3 text-right text-[11px] tabular-nums text-[#8E8E96]">
                      {formatPercent(risk.confidence)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          selectIncident(incident.id);
                          navigate('/console/attack-paths');
                        }}
                        className="inline-flex items-center gap-1 border border-[#26262B] bg-[#0B0B0E] px-2.5 py-1 text-[10px] uppercase text-[#E9E9EC] hover:border-[#FF4A0A] hover:text-[#FF4A0A]"
                      >
                        Trace
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {primaryIncident && (
            <div className="border-t border-[#26262B] bg-[#0B0B0E]/70 px-4 py-3">
              <div className="mb-1.5 font-mono text-[10px] uppercase text-[#8E8E96]">
                Evidence summary · {primaryIncident.incident.code}
              </div>
              <ol className="space-y-1.5 font-mono text-[11px] leading-relaxed text-[#E9E9EC]">
                {primaryIncident.incident.summarySentences.slice(0, 3).map((s, idx) => (
                  <li key={s.id} className="flex items-start gap-2">
                    <span className="text-[#8E8E96]">0{idx + 1}.</span>
                    <div>
                      <span>{s.text}</span>
                      <span className="ml-1.5 inline-flex flex-wrap gap-1.5">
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
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>

        {/* Right Charts */}
        <div className="flex flex-col gap-4 xl:col-span-5">
          <section className="border border-[#26262B] bg-[#111114] p-4">
            <div className="mb-1 flex items-center justify-between font-mono">
              <h2 className="text-xs font-semibold uppercase tracking-[0.04em] text-[#E9E9EC]">
                Event & Alert Trend
              </h2>
              <span className="text-[10px] text-[#8E8E96]">30m UTC</span>
            </div>
            <EChartBox
              option={trendOption}
              height={186}
              ariaLabel="Event and alert trend chart"
            />
          </section>

          <section className="border border-[#26262B] bg-[#111114] p-4">
            <div className="mb-1 flex items-center justify-between font-mono">
              <h2 className="text-xs font-semibold uppercase tracking-[0.04em] text-[#E9E9EC]">
                Alert Severity Breakdown
              </h2>
              <span className="text-[10px] text-[#8E8E96]">{alerts.length} total</span>
            </div>
            <EChartBox
              option={severityOption}
              height={136}
              ariaLabel="Alert severity breakdown"
            />
            <div className="mt-2 flex items-center justify-between border-t border-[#26262B] pt-2 font-mono text-[10px] text-[#8E8E96]">
              <span>Detection split</span>
              <div className="flex items-center gap-3">
                <DetectionBadge method="Rule" />
                <span className="text-[#E9E9EC]">
                  {alerts.filter((a) => a.detectionMethod === 'Rule').length}
                </span>
                <DetectionBadge method="ML" showSimulated />
                <span className="text-[#FF4A0A]">
                  {alerts.filter((a) => a.detectionMethod === 'ML').length}
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Alert Queue with Triage Actions + Case Notes */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <section className="border border-[#26262B] bg-[#111114] xl:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#26262B] px-4 py-3">
            <div>
              <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.04em] text-[#E9E9EC]">
                Alert Triage Queue
              </h2>
              <p className="mt-0.5 font-mono text-[10px] text-[#8E8E96]">
                Update status, reassign owner, or click an alert ID to inspect supporting log
              </p>
            </div>
            <div className="inline-flex border border-[#26262B] bg-[#08080A] p-0.5">
              {(['all', 'active', 'escalated'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setQueueFilter(f)}
                  className={`px-2.5 py-1 font-mono text-[10px] uppercase transition-colors ${
                    queueFilter === f
                      ? 'bg-[#17171C] text-[#FF4A0A]'
                      : 'text-[#8E8E96] hover:text-[#E9E9EC]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left font-mono text-[11px]">
              <thead>
                <tr className="border-b border-[#26262B] bg-[#0B0B0E] text-[10px] uppercase text-[#8E8E96]">
                  <th className="px-3.5 py-2">Alert</th>
                  <th className="px-3 py-2">Severity</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Assignee</th>
                  <th className="px-3 py-2 text-right">Age</th>
                  <th className="px-3.5 py-2 text-right">Quick Triage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#26262B]">
                {filteredAlerts.map((al) => {
                  const st = getAlertStatusLabel(al.status);
                  return (
                    <tr key={al.id} className="hover:bg-[#17171C]">
                      <td className="px-3.5 py-2.5">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (al.eventIds[0]) setInspectedEventId(al.eventIds[0]);
                            }}
                            className="text-[#FF4A0A] hover:underline"
                          >
                            {al.id}
                          </button>
                          <DetectionBadge method={al.detectionMethod} />
                        </div>
                        <div className="mt-0.5 max-w-[270px] truncate text-[#E9E9EC]">
                          {al.title}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <SeverityIndicator severity={al.severity} compact />
                      </td>
                      <td className="px-3 py-2.5">
                        <select
                          aria-label={`Status for ${al.id}`}
                          value={al.status}
                          onChange={(e) =>
                            updateAlertStatus(al.id, e.target.value as AlertStatus)
                          }
                          className={`border border-[#26262B] bg-[#08080A] px-2 py-1 text-[10px] uppercase ${st.textClass}`}
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt} className="text-[#E9E9EC]">
                              {opt}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2.5">
                        <select
                          aria-label={`Assignee for ${al.id}`}
                          value={al.assignee ?? 'Unassigned'}
                          onChange={(e) => assignAlert(al.id, e.target.value)}
                          className="border border-[#26262B] bg-[#08080A] px-2 py-1 text-[10px] text-[#E9E9EC]"
                        >
                          {ANALYST_ROSTER.map((name) => (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-[#8E8E96]">
                        {formatRelativeAge(al.timestamp, generatedAt)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateAlertStatus(al.id, 'escalated')}
                            className="border border-[#26262B] bg-[#0B0B0E] px-2 py-1 text-[9px] uppercase text-[#FF1F3D] hover:border-[#FF1F3D]"
                          >
                            Escalate
                          </button>
                          <button
                            type="button"
                            onClick={() => updateAlertStatus(al.id, 'resolved')}
                            className="border border-[#26262B] bg-[#0B0B0E] px-2 py-1 text-[9px] uppercase text-[#4ADE80] hover:border-[#4ADE80]"
                          >
                            Resolve
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Case Notes + Data Sources */}
        <div className="flex flex-col gap-4 xl:col-span-4">
          <section className="flex flex-col border border-[#26262B] bg-[#111114] p-4">
            <div className="mb-2.5 flex items-center justify-between border-b border-[#26262B] pb-2">
              <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.04em] text-[#E9E9EC]">
                Case Notes
              </h2>
              <span className="font-mono text-[10px] text-[#FF4A0A]">
                {incidents.find((i) => i.id === selectedIncidentId)?.code}
              </span>
            </div>

            <form onSubmit={handleNoteSubmit} className="mb-3 flex gap-1.5">
              <input
                type="text"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Add local analyst note..."
                aria-label="Add case note"
                className="min-w-0 flex-1 border border-[#26262B] bg-[#08080A] px-2.5 py-1.5 font-mono text-[11px] text-[#E9E9EC] placeholder-[#8E8E96]"
              />
              <button
                type="submit"
                aria-label="Save note"
                className="inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center border border-[#FF4A0A] bg-[#FF4A0A] text-[#08080A] hover:bg-[#ff5f26]"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </form>

            <div className="max-h-[156px] space-y-2 overflow-y-auto">
              {activeNotes.length === 0 ? (
                <p className="font-mono text-[11px] text-[#8E8E96]">No notes recorded yet.</p>
              ) : (
                activeNotes.map((note) => (
                  <div key={note.id} className="border border-[#26262B] bg-[#0B0B0E] p-2.5 font-mono text-[11px]">
                    <div className="flex items-center justify-between text-[10px] text-[#8E8E96]">
                      <span className="text-[#FF4A0A]">{note.author}</span>
                      <span>{formatUtcShort(note.createdAt)}Z</span>
                    </div>
                    <p className="mt-1 leading-relaxed text-[#E9E9EC]">{note.text}</p>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="border border-[#26262B] bg-[#111114]">
            <div className="flex items-center justify-between border-b border-[#26262B] px-4 py-2.5 font-mono">
              <h2 className="text-xs font-semibold uppercase tracking-[0.04em] text-[#E9E9EC]">
                Data Sources
              </h2>
              <span className="text-[10px] text-[#8E8E96]">Simulated</span>
            </div>
            <div className="divide-y divide-[#26262B]">
              {dataSources.slice(0, 5).map((src) => {
                const Icon =
                  src.status === 'healthy'
                    ? CheckCircle2
                    : src.status === 'degraded'
                    ? AlertTriangle
                    : WifiOff;
                const col =
                  src.status === 'healthy'
                    ? 'text-[#4ADE80]'
                    : src.status === 'degraded'
                    ? 'text-[#FF4A0A]'
                    : 'text-[#FF1F3D]';
                return (
                  <div key={src.id} className="flex items-center justify-between px-4 py-2 font-mono text-[11px]">
                    <span className="truncate text-[#E9E9EC]">{src.name}</span>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="text-[10px] tabular-nums text-[#8E8E96]">
                        {src.eventsIngested} ev
                      </span>
                      <span className={`inline-flex items-center gap-1 text-[10px] uppercase ${col}`}>
                        <Icon className="h-3 w-3" aria-hidden="true" />
                        {src.status === 'healthy' ? 'OK' : 'Lag'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
