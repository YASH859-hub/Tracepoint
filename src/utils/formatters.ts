import type { AlertStatus, Severity } from '../types/security';

export function formatUtcTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().slice(11, 19) + 'Z';
}

export function formatUtcShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().slice(11, 16);
}

export function formatUtcDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 19)} UTC`;
}

export function formatRelativeAge(iso: string, refIso?: string | null): string {
  const t = new Date(iso).getTime();
  const ref = refIso ? new Date(refIso).getTime() : Date.parse('2026-12-25T22:00:00Z');
  if (Number.isNaN(t) || Number.isNaN(ref)) return '—';
  const diffMin = Math.max(1, Math.round((ref - t) / 60000));
  if (diffMin < 60) return `${diffMin}m`;
  const hrs = Math.floor(diffMin / 60);
  const rem = diffMin % 60;
  return rem === 0 ? `${hrs}h` : `${hrs}h ${rem}m`;
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes >= 1_000_000_000) return `${(bytes / 1_000_000_000).toFixed(2)} GB`;
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  if (bytes >= 1_000) return `${(bytes / 1_000).toFixed(1)} KB`;
  return `${bytes} B`;
}

export function formatPercent(val: number): string {
  return `${Math.round(Math.max(0, Math.min(1, val)) * 100)}%`;
}

/**
 * Palette discipline:
 * - Red #FF1F3D strictly reserved for critical/attack
 * - Orange #FF4A0A for high accent / active triage
 * - Amber #D97706 / #E9E9EC / #8E8E96 for lower severity bands
 */
export function getSeverityStyle(severity: Severity): {
  color: string;
  textClass: string;
  bgClass: string;
  borderClass: string;
  label: string;
} {
  switch (severity) {
    case 'critical':
      return {
        color: '#FF1F3D',
        textClass: 'text-[#FF1F3D]',
        bgClass: 'bg-[#FF1F3D]/10',
        borderClass: 'border-[#FF1F3D]/45',
        label: 'Critical',
      };
    case 'high':
      return {
        color: '#FF4A0A',
        textClass: 'text-[#FF4A0A]',
        bgClass: 'bg-[#FF4A0A]/10',
        borderClass: 'border-[#FF4A0A]/45',
        label: 'High',
      };
    case 'medium':
      return {
        color: '#E9E9EC',
        textClass: 'text-[#E9E9EC]',
        bgClass: 'bg-[#E9E9EC]/8',
        borderClass: 'border-[#383840]',
        label: 'Medium',
      };
    case 'low':
      return {
        color: '#8E8E96',
        textClass: 'text-[#8E8E96]',
        bgClass: 'bg-[#17171C]',
        borderClass: 'border-[#26262B]',
        label: 'Low',
      };
  }
}

export function getAlertStatusLabel(status: AlertStatus): {
  label: string;
  textClass: string;
} {
  switch (status) {
    case 'open':
      return { label: 'Open', textClass: 'text-[#FF4A0A]' };
    case 'triaging':
      return { label: 'Triaging', textClass: 'text-[#E9E9EC]' };
    case 'escalated':
      return { label: 'Escalated', textClass: 'text-[#FF1F3D]' };
    case 'acknowledged':
      return { label: 'Acknowledged', textClass: 'text-[#8E8E96]' };
    case 'benign':
      return { label: 'Benign', textClass: 'text-[#4ADE80]' };
    case 'resolved':
      return { label: 'Resolved', textClass: 'text-[#4ADE80]' };
  }
}
