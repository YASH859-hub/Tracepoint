import { ArrowRight, ExternalLink, Layers, Link2, ShieldAlert } from 'lucide-react';
import type { GraphEdge, GraphNode, SecurityEvent } from '../../types/security';
import { SlideDrawer } from '../common/SlideDrawer';
import { DetectionBadge, SeverityIndicator } from '../common/SeverityIndicator';
import { ZONE_METADATA } from '../../data/seedGenerator';
import { formatBytes, formatPercent, formatUtcTime } from '../../utils/formatters';
import { describeEdgeConfidence } from '../../services/riskEngine';

interface EvidenceDrawerProps {
  node: GraphNode | null;
  edge: GraphEdge | null;
  sourceNode?: GraphNode;
  targetNode?: GraphNode;
  allEvents: SecurityEvent[];
  onClose: () => void;
  onInspectEvent: (eventId: string) => void;
}

export function EvidenceDrawer({
  node,
  edge,
  sourceNode,
  targetNode,
  allEvents,
  onClose,
  onInspectEvent,
}: EvidenceDrawerProps) {
  const open = Boolean(node || edge);
  const eventMap = new Map(allEvents.map((e) => [e.id, e]));

  const supportingIds = edge ? edge.eventIds : node ? node.relatedEventIds : [];
  const supportingEvents = supportingIds
    .map((id) => eventMap.get(id))
    .filter((e): e is SecurityEvent => Boolean(e));

  const edgeIsAttacked = edge && edge.incidentId && edge.basis === 'observed' && edge.suspectedPath;

  return (
    <SlideDrawer
      open={open}
      onClose={onClose}
      title={edge ? edge.label : node ? node.label : 'Evidence'}
      subtitle={
        edge
          ? `${edgeIsAttacked ? 'Attacked' : edge.incidentId ? 'Suspected' : 'Not attacked'} · ${edge.protocol} · ${edge.id}`
          : node
          ? `${node.ip} · ${ZONE_METADATA[node.zone].label} Zone`
          : undefined
      }
      widthClass="max-w-[460px]"
    >
      {edge && (
        <div className="space-y-4">
          <div className="border border-[#26262B] bg-[#111114] p-3.5">
            <div className="flex items-center gap-2 font-mono text-[11px] font-medium text-[#E9E9EC]">
              <span className="truncate">{sourceNode?.label ?? edge.source}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#8E8E96]" aria-hidden="true" />
              <span className="truncate">{targetNode?.label ?? edge.target}</span>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] uppercase">
              <span
                className={`inline-flex items-center gap-1 font-medium ${
                  edge.basis === 'observed' ? 'text-[#E9E9EC]' : 'text-[#FF4A0A]'
                }`}
              >
                <Link2 className="h-3 w-3" aria-hidden="true" />
                {edge.basis === 'observed' ? 'Observed (Solid)' : 'Inferred (Dashed)'}
              </span>
              {edge.incidentId && (
                <>
                  <span className="text-[#26262B]" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#FF1F3D]">
                    <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                    {edgeIsAttacked ? 'Attacked' : 'Suspected'}
                  </span>
                </>
              )}
            </div>
          </div>

          <section className="space-y-1.5">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#E9E9EC]">
              Why this link exists
            </h3>
            <p className="font-mono text-xs leading-relaxed text-[#8E8E96]">{edge.whyExists}</p>
          </section>

          <dl className="grid grid-cols-3 gap-2.5 border border-[#26262B] bg-[#111114] p-3 text-center">
            <div>
              <dt className="font-mono text-[10px] uppercase text-[#8E8E96]">Confidence</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#E9E9EC]">
                {formatPercent(edge.confidence)}
              </dd>
            </div>
            <div className="border-x border-[#26262B]">
              <dt className="font-mono text-[10px] uppercase text-[#8E8E96]">Score Effect</dt>
              <dd
                className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                  edge.scoreEffect > 0 ? 'text-[#FF4A0A]' : 'text-[#8E8E96]'
                }`}
              >
                +{edge.scoreEffect} pts
              </dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase text-[#8E8E96]">Volume</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#E9E9EC]">
                {formatBytes(edge.bytesTransferred)}
              </dd>
            </div>
          </dl>
          <p className="font-mono text-[10px] text-[#8E8E96]">
            {describeEdgeConfidence(edge.basis, edge.confidence)}.
          </p>

          <section className="space-y-2 border-t border-[#26262B] pt-3.5">
            <div className="flex items-center justify-between">
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#E9E9EC]">
                Supporting Events ({supportingEvents.length})
              </h3>
              <span className="font-mono text-[10px] text-[#8E8E96]">Click for raw JSON</span>
            </div>
            <div className="space-y-2">
              {supportingEvents.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => onInspectEvent(ev.id)}
                  className="w-full border border-[#26262B] bg-[#111114] p-3 text-left transition-colors hover:border-[#FF4A0A]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[#FF4A0A]">{ev.id}</span>
                    <div className="flex items-center gap-2">
                      <DetectionBadge method={ev.detectionMethod} />
                      <SeverityIndicator severity={ev.severity} compact />
                    </div>
                  </div>
                  <p className="mt-1.5 font-mono text-xs text-[#E9E9EC]">{ev.summary}</p>
                  <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-[#8E8E96]">
                    <span>{formatUtcTime(ev.timestamp)} · {ev.sourceSystem}</span>
                    <span className="inline-flex items-center gap-1 text-[#FF4A0A]">
                      Inspect
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {node && (
        <div className="space-y-4">
          <div className="border border-[#26262B] bg-[#111114] p-3.5">
            <div className="flex items-center justify-between gap-2 font-mono text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#E9E9EC]">
                <Layers className="h-3.5 w-3.5 text-[#FF4A0A]" aria-hidden="true" />
                {ZONE_METADATA[node.zone].label} Zone
              </span>
              <span className="text-[11px] text-[#8E8E96]">{node.ip}</span>
            </div>
            <p className="mt-2 font-mono text-xs leading-relaxed text-[#8E8E96]">
              {node.whyIncluded}
            </p>
          </div>

          <dl className="grid grid-cols-3 gap-2.5 border border-[#26262B] bg-[#111114] p-3 text-center">
            <div>
              <dt className="font-mono text-[10px] uppercase text-[#8E8E96]">Criticality</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#E9E9EC]">
                {Math.round(node.criticality * 100)}/100
              </dd>
            </div>
            <div className="border-x border-[#26262B]">
              <dt className="font-mono text-[10px] uppercase text-[#8E8E96]">Confidence</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#E9E9EC]">
                {formatPercent(node.confidence)}
              </dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase text-[#8E8E96]">Score Effect</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#FF4A0A]">
                +{node.riskContribution} pts
              </dd>
            </div>
          </dl>

          {node.identityNames.length > 0 && (
            <div className="font-mono text-xs">
              <span className="text-[#8E8E96]">Identities: </span>
              <span className="text-[#E9E9EC]">{node.identityNames.join(', ')}</span>
            </div>
          )}

          <section className="space-y-2 border-t border-[#26262B] pt-3.5">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#E9E9EC]">
              Correlated Events ({supportingEvents.length})
            </h3>
            <div className="space-y-2">
              {supportingEvents.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => onInspectEvent(ev.id)}
                  className="w-full border border-[#26262B] bg-[#111114] p-3 text-left transition-colors hover:border-[#FF4A0A]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[#FF4A0A]">{ev.id}</span>
                    <div className="flex items-center gap-2">
                      <DetectionBadge method={ev.detectionMethod} />
                      <SeverityIndicator severity={ev.severity} compact />
                    </div>
                  </div>
                  <p className="mt-1.5 font-mono text-xs text-[#E9E9EC]">{ev.summary}</p>
                  <div className="mt-1.5 font-mono text-[10px] text-[#8E8E96]">
                    {formatUtcTime(ev.timestamp)} · {ev.sourceSystem}
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
    </SlideDrawer>
  );
}
