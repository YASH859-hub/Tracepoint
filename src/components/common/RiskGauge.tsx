import { HelpCircle } from 'lucide-react';
import type { RiskScoreBreakdown } from '../../types/security';
import { formatPercent, getSeverityStyle } from '../../utils/formatters';
import { RISK_FORMULA_LABEL } from '../../services/riskEngine';
import { AnimatedNumber } from './AnimatedNumber';

export function RiskScoreBadge({
  breakdown,
  showConfidence = true,
  compact = false,
}: {
  breakdown: RiskScoreBreakdown;
  showConfidence?: boolean;
  compact?: boolean;
}) {
  const meta = getSeverityStyle(breakdown.band);

  return (
    <div className="inline-flex items-center gap-2">
      <div className="inline-flex items-baseline gap-1">
        <AnimatedNumber
          value={breakdown.score}
          className={`font-doto font-bold ${compact ? 'text-lg' : 'text-2xl'} ${meta.textClass}`}
        />
        <span className="font-mono text-[10px] text-[#8E8E96]">/100</span>
      </div>
      <span className={`font-mono text-[11px] font-medium uppercase whitespace-nowrap ${meta.textClass}`}>
        {breakdown.bandLabel}
      </span>
      {showConfidence && (
        <>
          <span className="text-[#26262B]" aria-hidden="true">·</span>
          <span className="font-mono text-[10px] tabular-nums text-[#8E8E96] whitespace-nowrap">
            Conf {formatPercent(breakdown.confidence)}
          </span>
        </>
      )}
    </div>
  );
}

export function RiskBreakdownCard({
  breakdown,
  title = 'Risk Score Breakdown',
  compact = false,
}: {
  breakdown: RiskScoreBreakdown;
  title?: string;
  compact?: boolean;
}) {
  const meta = getSeverityStyle(breakdown.band);

  return (
    <div className={`border border-[#26262B] bg-[#111114] ${compact ? 'p-3.5' : 'p-4'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#26262B] pb-3">
        <div>
          <div className="flex items-center gap-1.5">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.04em] text-[#E9E9EC]">
              {title}
            </h3>
            <span
              className="text-[#8E8E96]"
              title={`Formula: ${RISK_FORMULA_LABEL}. Weights are initial assumptions.`}
            >
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-0.5 font-mono text-[10px] text-[#8E8E96]">
            Initial assumption weights · ML inputs simulated
          </p>
        </div>

        <div className="flex items-center gap-4 text-right">
          <div>
            <div className="font-mono text-[10px] uppercase text-[#8E8E96]">Risk</div>
            <div className={`flex items-baseline gap-1 font-doto text-xl font-bold leading-tight ${meta.textClass}`}>
              <AnimatedNumber value={breakdown.score} />
              <span className="font-mono text-[10px] font-medium uppercase">{breakdown.bandLabel}</span>
            </div>
          </div>
          <div className="h-7 w-px bg-[#26262B]" aria-hidden="true" />
          <div>
            <div className="font-mono text-[10px] uppercase text-[#8E8E96]">Confidence</div>
            <div className="font-mono text-sm font-semibold leading-tight tabular-nums text-[#E9E9EC]">
              {formatPercent(breakdown.confidence)}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3 space-y-2.5">
        {breakdown.contributions.map((c) => {
          const fillPct = Math.round(c.rawValue * 100);
          const barColor = c.isSimulatedMl
            ? '#FF4A0A'
            : c.rawValue >= 0.8
            ? '#FF1F3D'
            : c.rawValue >= 0.55
            ? '#FF4A0A'
            : c.rawValue >= 0.3
            ? '#E9E9EC'
            : '#8E8E96';

          return (
            <div key={c.factor} className="space-y-1">
              <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                <span className="truncate text-[#E9E9EC]">
                  {c.label}
                  <span className="ml-1.5 text-[10px] text-[#8E8E96]">
                    (w:{c.weight})
                  </span>
                </span>
                <span className="whitespace-nowrap tabular-nums text-[#E9E9EC]">
                  {c.weightedPoints.toFixed(1)}
                  <span className="text-[#8E8E96]">/{c.weight}</span>
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden bg-[#08080A]">
                <div
                  className="h-full transition-all duration-200"
                  style={{ width: `${fillPct}%`, backgroundColor: barColor }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-3 border-t border-[#26262B] pt-2.5 font-mono text-[10px] text-[#8E8E96]">
        Bands: 0–24 Low · 25–49 Medium · 50–79 High · 80–100 Critical
      </div>
    </div>
  );
}
