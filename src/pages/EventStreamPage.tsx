import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Pause, Play, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { useTracepointStore } from '../store/useTracepointStore';
import { DetectionBadge, SeverityIndicator } from '../components/common/SeverityIndicator';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/common/StateViews';
import { formatUtcTime } from '../utils/formatters';
import type { DetectionMethod, SecurityEvent, Severity } from '../types/security';

export function EventStreamPage() {
  const {
    loading,
    error,
    events,
    identities,
    livePaused,
    liveEventsReceived,
    setLivePaused,
    startLiveStream,
    stopLiveStream,
    setInspectedEventId,
    loadInitialData,
  } = useTracepointStore();

  const [query, setQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<Severity | 'all'>('all');
  const [methodFilter, setMethodFilter] = useState<DetectionMethod | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<SecurityEvent['category'] | 'all'>('all');
  const [incidentOnly, setIncidentOnly] = useState(false);

  useEffect(() => {
    startLiveStream();
    return () => stopLiveStream();
  }, [startLiveStream, stopLiveStream]);

  const identityMap = useMemo(
    () => new Map(identities.map((i) => [i.id, i.username])),
    [identities]
  );

  const filteredEvents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...events]
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .filter((ev) => {
        if (severityFilter !== 'all' && ev.severity !== severityFilter) return false;
        if (methodFilter !== 'all' && ev.detectionMethod !== methodFilter) return false;
        if (categoryFilter !== 'all' && ev.category !== categoryFilter) return false;
        if (incidentOnly && !ev.incidentId) return false;
        if (q) {
          const user = ev.identityId ? identityMap.get(ev.identityId) ?? '' : '';
          const haystack = `${ev.id} ${ev.action} ${ev.summary} ${ev.srcIp} ${ev.dstIp} ${ev.sourceSystem} ${user} ${ev.ruleId ?? ''} ${ev.tags.join(' ')}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      });
  }, [events, query, severityFilter, methodFilter, categoryFilter, incidentOnly, identityMap]);

  const resetFilters = () => {
    setQuery('');
    setSeverityFilter('all');
    setMethodFilter('all');
    setCategoryFilter('all');
    setIncidentOnly(false);
  };

  if (loading) return <LoadingSkeleton rows={10} label="Loading event stream" />;
  if (error) return <ErrorState message={error} onRetry={() => void loadInitialData()} />;

  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#26262B] bg-[#111114] px-4 py-3">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E8E96]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search IP, event ID, user, rule..."
              aria-label="Filter events"
              className="w-full border border-[#26262B] bg-[#08080A] py-1.5 pl-8 pr-3 font-mono text-xs text-[#E9E9EC] placeholder-[#8E8E96]"
            />
          </div>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as Severity | 'all')}
            aria-label="Filter by severity"
            className="border border-[#26262B] bg-[#08080A] px-2.5 py-1.5 font-mono text-[11px] text-[#E9E9EC]"
          >
            <option value="all">All severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <div className="inline-flex border border-[#26262B] bg-[#08080A] p-0.5" role="group">
            {(['all', 'Rule', 'ML'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMethodFilter(m)}
                className={`px-2.5 py-1 font-mono text-[10px] uppercase whitespace-nowrap transition-colors ${
                  methodFilter === m
                    ? 'bg-[#17171C] text-[#FF4A0A]'
                    : 'text-[#8E8E96] hover:text-[#E9E9EC]'
                }`}
              >
                {m === 'all' ? 'All' : m === 'ML' ? 'ML (Sim)' : 'Rule'}
              </button>
            ))}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as SecurityEvent['category'] | 'all')}
            aria-label="Filter by category"
            className="border border-[#26262B] bg-[#08080A] px-2.5 py-1.5 font-mono text-[11px] text-[#E9E9EC]"
          >
            <option value="all">All categories</option>
            <option value="auth">auth</option>
            <option value="privilege">privilege</option>
            <option value="network">network</option>
            <option value="process">process</option>
            <option value="database">database</option>
            <option value="storage">storage</option>
            <option value="dns">dns</option>
            <option value="endpoint">endpoint</option>
          </select>

          <button
            type="button"
            onClick={() => setIncidentOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[10px] uppercase whitespace-nowrap transition-colors ${
              incidentOnly
                ? 'border-[#FF1F3D] bg-[#FF1F3D]/12 text-[#FF1F3D]'
                : 'border-[#26262B] bg-[#08080A] text-[#8E8E96] hover:text-[#E9E9EC]'
            }`}
          >
            <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
            Attack-linked
          </button>

          {(query || severityFilter !== 'all' || methodFilter !== 'all' || categoryFilter !== 'all' || incidentOnly) && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 px-2 py-1.5 font-mono text-[10px] uppercase text-[#8E8E96] hover:text-[#E9E9EC]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Reset
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-3 border-l border-[#26262B] pl-3">
          <div className="text-right font-mono text-[10px]">
            <div className="uppercase text-[#E9E9EC]">
              {livePaused ? 'Paused' : 'Live (Sim)'}
            </div>
            <div className="tabular-nums text-[#8E8E96]">
              {filteredEvents.length} rows · +{liveEventsReceived}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLivePaused(!livePaused)}
            className={`inline-flex items-center gap-1.5 border px-3 py-1.5 font-mono text-[10px] uppercase whitespace-nowrap transition-colors ${
              livePaused
                ? 'border-[#4ADE80]/60 bg-[#4ADE80]/10 text-[#4ADE80]'
                : 'border-[#FF4A0A]/60 bg-[#FF4A0A]/10 text-[#FF4A0A]'
            }`}
          >
            {livePaused ? (
              <>
                <Play className="h-3 w-3" aria-hidden="true" />
                Resume
              </>
            ) : (
              <>
                <Pause className="h-3 w-3" aria-hidden="true" />
                Pause
              </>
            )}
          </button>
        </div>
      </div>

      {filteredEvents.length === 0 ? (
        <EmptyState
          title="No matching events"
          description="No synthetic events matched the current filter criteria."
          actionLabel="Reset filters"
          onAction={resetFilters}
        />
      ) : (
        <div className="min-h-0 flex-1 overflow-auto border border-[#26262B] bg-[#111114]">
          <table className="w-full min-w-[980px] text-left font-mono text-xs">
            <thead className="sticky top-0 z-10 border-b border-[#26262B] bg-[#0B0B0E] text-[10px] uppercase text-[#8E8E96]">
              <tr>
                <th className="px-3.5 py-2.5">UTC</th>
                <th className="px-3 py-2.5">Event ID</th>
                <th className="px-3 py-2.5">Severity</th>
                <th className="px-3 py-2.5">Detection</th>
                <th className="px-3 py-2.5">Source / Dest IP</th>
                <th className="px-3 py-2.5">Identity</th>
                <th className="px-3 py-2.5">Summary</th>
                <th className="px-3.5 py-2.5 text-right">ML (Sim)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26262B]/80">
              {filteredEvents.slice(0, 180).map((ev) => (
                <motion.tr
                  key={ev.id}
                  initial={ev.id.startsWith('EVT-LIVE') ? { opacity: 0, backgroundColor: 'rgba(255,74,10,0.16)' } : false}
                  animate={{ opacity: 1, backgroundColor: 'rgba(17,17,20,0)' }}
                  transition={{ duration: 0.35 }}
                  tabIndex={0}
                  onClick={() => setInspectedEventId(ev.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setInspectedEventId(ev.id);
                    }
                  }}
                  className="cursor-pointer transition-colors hover:bg-[#17171C] focus-visible:bg-[#17171C]"
                >
                  <td className="whitespace-nowrap px-3.5 py-2 text-[11px] tabular-nums text-[#8E8E96]">
                    {formatUtcTime(ev.timestamp)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-[11px] text-[#FF4A0A]">
                    {ev.id}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <SeverityIndicator severity={ev.severity} compact />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <DetectionBadge method={ev.detectionMethod} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-[11px] tabular-nums text-[#E9E9EC]">
                    {ev.srcIp} <span className="text-[#8E8E96]">→</span> {ev.dstIp}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-[11px] text-[#8E8E96]">
                    {ev.identityId ? identityMap.get(ev.identityId) ?? '—' : '—'}
                  </td>
                  <td className="max-w-[360px] truncate px-3 py-2 text-[11px] text-[#E9E9EC]">
                    <span className="mr-1.5 text-[10px] text-[#8E8E96]">{ev.action}</span>
                    {ev.summary}
                  </td>
                  <td
                    className={`whitespace-nowrap px-3.5 py-2 text-right text-[11px] tabular-nums ${
                      ev.mlAnomalyScore >= 0.8
                        ? 'text-[#FF1F3D]'
                        : ev.mlAnomalyScore >= 0.5
                        ? 'text-[#FF4A0A]'
                        : 'text-[#8E8E96]'
                    }`}
                  >
                    {ev.mlAnomalyScore.toFixed(2)}
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
