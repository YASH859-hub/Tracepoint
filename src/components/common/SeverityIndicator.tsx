import { AlertOctagon, AlertTriangle, CheckCircle2, Info, Cpu, ScrollText } from 'lucide-react';
import type { DetectionMethod, Severity } from '../../types/security';
import { getSeverityStyle } from '../../utils/formatters';

export function SeverityIndicator({
  severity,
  compact = false,
}: {
  severity: Severity;
  compact?: boolean;
}) {
  const meta = getSeverityStyle(severity);
  const Icon =
    severity === 'critical'
      ? AlertOctagon
      : severity === 'high'
      ? AlertTriangle
      : severity === 'medium'
      ? Info
      : CheckCircle2;

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 font-mono font-medium uppercase tracking-[0.03em] ${
        compact ? 'text-[10px]' : 'text-[11px]'
      } ${meta.textClass}`}
      aria-label={`Severity ${meta.label}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}

export function DetectionBadge({
  method,
  showSimulated = false,
}: {
  method: DetectionMethod;
  showSimulated?: boolean;
}) {
  if (method === 'ML') {
    return (
      <span
        className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 font-mono text-[10px] font-medium uppercase tracking-[0.03em] text-[#FF4A0A]"
        title="Simulated mock ML anomaly detection input"
      >
        <Cpu className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{showSimulated ? 'ML (Sim)' : 'ML'}</span>
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 font-mono text-[10px] font-medium uppercase tracking-[0.03em] text-[#E9E9EC]"
      title="Deterministic correlation rule detection"
    >
      <ScrollText className="h-3 w-3 shrink-0 text-[#8E8E96]" aria-hidden="true" />
      <span>Rule</span>
    </span>
  );
}
