import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import type { SecurityEvent } from '../../types/security';
import { SlideDrawer } from './SlideDrawer';
import { DetectionBadge, SeverityIndicator } from './SeverityIndicator';
import { formatBytes, formatPercent, formatUtcDateTime } from '../../utils/formatters';

interface EventDetailDrawerProps {
  event: SecurityEvent | null;
  identityName?: string;
  srcHostname?: string;
  dstHostname?: string;
  onClose: () => void;
}

export function EventDetailDrawer({
  event,
  identityName,
  srcHostname,
  dstHostname,
  onClose,
}: EventDetailDrawerProps) {
  const [tab, setTab] = useState<'normalized' | 'raw'>('normalized');
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (!event) return;
    navigator.clipboard?.writeText(JSON.stringify(event.rawLog, null, 2));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <SlideDrawer
      open={Boolean(event)}
      onClose={onClose}
      title={event ? event.action : 'Event Detail'}
      subtitle={event ? `${event.id} · ${formatUtcDateTime(event.timestamp)}` : undefined}
    >
      {event && (
        <div className="space-y-4">
          <div className="border border-[#26262B] bg-[#111114] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#26262B] pb-2.5">
              <SeverityIndicator severity={event.severity} />
              <div className="flex items-center gap-3 font-mono text-[10px] text-[#8E8E96]">
                <DetectionBadge method={event.detectionMethod} showSimulated />
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">Conf {formatPercent(event.confidence)}</span>
              </div>
            </div>
            <p className="mt-2.5 font-mono text-xs leading-relaxed text-[#E9E9EC]">
              {event.summary}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 border-b border-[#26262B] pb-2">
            <div className="inline-flex border border-[#26262B] bg-[#08080A] p-0.5">
              <button
                type="button"
                onClick={() => setTab('normalized')}
                className={`px-3 py-1 font-mono text-[11px] uppercase transition-colors whitespace-nowrap ${
                  tab === 'normalized'
                    ? 'bg-[#17171C] text-[#FF4A0A]'
                    : 'text-[#8E8E96] hover:text-[#E9E9EC]'
                }`}
              >
                Normalized
              </button>
              <button
                type="button"
                onClick={() => setTab('raw')}
                className={`px-3 py-1 font-mono text-[11px] uppercase transition-colors whitespace-nowrap ${
                  tab === 'raw'
                    ? 'bg-[#17171C] text-[#FF4A0A]'
                    : 'text-[#8E8E96] hover:text-[#E9E9EC]'
                }`}
              >
                Raw JSON
              </button>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 border border-[#26262B] bg-[#111114] px-2.5 py-1 font-mono text-[10px] uppercase text-[#E9E9EC] hover:border-[#FF4A0A]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#4ADE80]" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>

          {tab === 'normalized' ? (
            <dl className="divide-y divide-[#26262B] border border-[#26262B] bg-[#111114] font-mono text-[11px]">
              {[
                ['Event ID', event.id],
                ['Source System', event.sourceSystem],
                ['Category', event.category],
                ['Identity', identityName ?? event.identityId ?? '—'],
                ['Source Endpoint', `${event.srcIp}${srcHostname ? ` (${srcHostname})` : ''}`],
                ['Destination Endpoint', `${event.dstIp}${dstHostname ? ` (${dstHostname})` : ''}`],
                ['Rule Trigger', event.ruleId ? `${event.ruleId} — ${event.ruleName ?? ''}` : 'None (ML input)'],
                ['ML Anomaly (Sim)', event.mlAnomalyScore.toFixed(2)],
                ['Confidence', formatPercent(event.confidence)],
                ['Threat Intel Match', event.threatIntelMatch.toFixed(2)],
                ['Privilege Factor', event.privilegeFactor.toFixed(2)],
                ['Bytes Out', formatBytes(event.bytesOut)],
                ['Incident Link', event.incidentId ? event.incidentId.toUpperCase() : 'Unlinked baseline'],
                ['Tags', event.tags.join(' · ')],
              ].map(([label, val]) => (
                <div key={label} className="grid grid-cols-12 gap-2 px-3.5 py-2.5">
                  <dt className="col-span-5 text-[#8E8E96]">{label}</dt>
                  <dd className="col-span-7 break-all text-right tabular-nums text-[#E9E9EC]">
                    {val}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <pre className="overflow-x-auto border border-[#26262B] bg-[#08080A] p-4 font-mono text-[11px] leading-relaxed text-[#E9E9EC]">
              {JSON.stringify(event.rawLog, null, 2)}
            </pre>
          )}
        </div>
      )}
    </SlideDrawer>
  );
}
