import { useEffect } from 'react';
import { FastForward, Pause, Play, Rewind, SkipBack, SkipForward } from 'lucide-react';
import type { IncidentStage, RiskScoreBreakdown, SecurityEvent } from '../../types/security';
import { formatUtcTime, getSeverityStyle } from '../../utils/formatters';
import { AnimatedNumber } from '../common/AnimatedNumber';

interface TimeMachineProps {
  timelineEvents: SecurityEvent[];
  stages: IncidentStage[];
  currentIndex: number;
  playing: boolean;
  speed: 0.5 | 1 | 2 | 4;
  currentRisk: RiskScoreBreakdown;
  onIndexChange: (index: number) => void;
  onTogglePlay: () => void;
  onSpeedChange: (speed: 0.5 | 1 | 2 | 4) => void;
}

const SPEEDS: Array<0.5 | 1 | 2 | 4> = [0.5, 1, 2, 4];

export function TimeMachine({
  timelineEvents,
  stages,
  currentIndex,
  playing,
  speed,
  currentRisk,
  onIndexChange,
  onTogglePlay,
  onSpeedChange,
}: TimeMachineProps) {
  const maxIndex = Math.max(0, timelineEvents.length - 1);
  const clampedIdx = Math.min(maxIndex, Math.max(0, currentIndex));
  const currentEvent = timelineEvents[clampedIdx];
  const riskMeta = getSeverityStyle(currentRisk.band);

  useEffect(() => {
    if (!playing || timelineEvents.length <= 1) return;
    const intervalMs = Math.max(220, Math.round(980 / speed));
    const timer = window.setInterval(() => {
      if (clampedIdx >= maxIndex) {
        onTogglePlay();
      } else {
        onIndexChange(clampedIdx + 1);
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [playing, clampedIdx, maxIndex, speed, timelineEvents.length, onIndexChange, onTogglePlay]);

  const activeStage = stages
    .slice()
    .reverse()
    .find((s) => currentEvent && s.timestamp <= currentEvent.timestamp);

  return (
    <section
      aria-label="Attack Paths hop-by-hop replay"
      className="border border-[#26262B] bg-[#111114] px-4 py-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onIndexChange(0)}
            disabled={clampedIdx <= 0}
            aria-label="Rewind to start"
            className="inline-flex h-8 w-8 items-center justify-center border border-[#26262B] bg-[#0B0B0E] text-[#E9E9EC] hover:border-[#FF4A0A] disabled:opacity-35"
          >
            <SkipBack className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onIndexChange(Math.max(0, clampedIdx - 1))}
            disabled={clampedIdx <= 0}
            aria-label="Step back one hop"
            className="inline-flex h-8 w-8 items-center justify-center border border-[#26262B] bg-[#0B0B0E] text-[#E9E9EC] hover:border-[#FF4A0A] disabled:opacity-35"
          >
            <Rewind className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (clampedIdx >= maxIndex && !playing) {
                onIndexChange(0);
              }
              onTogglePlay();
            }}
            aria-label={playing ? 'Pause replay' : 'Play replay'}
            className="inline-flex h-8 items-center gap-1.5 border border-[#FF4A0A] bg-[#FF4A0A]/15 px-3 font-mono text-[11px] font-medium uppercase text-[#FF4A0A] hover:bg-[#FF4A0A]/25"
          >
            {playing ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                Pause
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                {clampedIdx >= maxIndex ? 'Replay' : 'Play'}
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => onIndexChange(Math.min(maxIndex, clampedIdx + 1))}
            disabled={clampedIdx >= maxIndex}
            aria-label="Step forward one hop"
            className="inline-flex h-8 w-8 items-center justify-center border border-[#26262B] bg-[#0B0B0E] text-[#E9E9EC] hover:border-[#FF4A0A] disabled:opacity-35"
          >
            <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onIndexChange(maxIndex)}
            disabled={clampedIdx >= maxIndex}
            aria-label="Jump to final hop"
            className="inline-flex h-8 w-8 items-center justify-center border border-[#26262B] bg-[#0B0B0E] text-[#E9E9EC] hover:border-[#FF4A0A] disabled:opacity-35"
          >
            <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <div className="ml-2 inline-flex border border-[#26262B] bg-[#08080A] p-0.5">
            {SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onSpeedChange(s)}
                className={`px-2 py-0.5 font-mono text-[10px] transition-colors ${
                  speed === s
                    ? 'bg-[#17171C] text-[#FF4A0A]'
                    : 'text-[#8E8E96] hover:text-[#E9E9EC]'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>
        </div>

        <div className="min-w-0 flex-1 px-2 font-mono text-xs">
          {currentEvent ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="tabular-nums text-[#FF4A0A]">
                {formatUtcTime(currentEvent.timestamp)}
              </span>
              <span className="text-[#26262B]" aria-hidden="true">·</span>
              <span className="text-[#8E8E96]">{currentEvent.id}</span>
              <span className="text-[#26262B]" aria-hidden="true">·</span>
              <span className="truncate font-semibold text-[#E9E9EC]">
                {activeStage ? activeStage.label : 'Start'}
              </span>
            </div>
          ) : (
            <span className="text-[#8E8E96]">No timeline events</span>
          )}
        </div>

        <div className="shrink-0 border-l border-[#26262B] pl-3 text-right">
          <div className="font-mono text-[10px] uppercase text-[#8E8E96]">Risk at hop</div>
          <div className={`flex items-baseline justify-end gap-1 font-doto text-lg font-bold leading-tight ${riskMeta.textClass}`}>
            <AnimatedNumber value={currentRisk.score} />
            <span className="font-mono text-[10px] font-normal text-[#8E8E96]">/100</span>
            <span className="ml-1 font-mono text-[10px] font-medium uppercase">
              {currentRisk.bandLabel}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <span className="font-mono text-[10px] tabular-nums text-[#8E8E96]">
          Hop {clampedIdx + 1}/{timelineEvents.length}
        </span>
        <input
          type="range"
          min={0}
          max={maxIndex}
          value={clampedIdx}
          onChange={(e) => onIndexChange(Number(e.target.value))}
          aria-label="Attack timeline scrubber"
          className="tp-scrubber flex-1"
        />
        <span className="hidden font-mono text-[10px] text-[#8E8E96] sm:inline">
          Space: play/pause · Fixed layout
        </span>
      </div>

      {stages.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[#26262B] pt-2.5">
          {stages.map((stage, i) => {
            const firstIdx = timelineEvents.findIndex((e) => e.timestamp >= stage.timestamp);
            const reached = currentEvent ? currentEvent.timestamp >= stage.timestamp : false;
            const isCurrent = activeStage?.key === stage.key;

            return (
              <button
                key={stage.key}
                type="button"
                onClick={() => {
                  if (firstIdx >= 0) onIndexChange(firstIdx);
                }}
                className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] transition-colors ${
                  isCurrent
                    ? 'border-[#FF1F3D] bg-[#FF1F3D]/12 text-[#E9E9EC]'
                    : reached
                    ? 'border-[#26262B] bg-[#0B0B0E] text-[#E9E9EC] hover:border-[#FF4A0A]'
                    : 'border-[#26262B]/60 bg-[#08080A] text-[#8E8E96] hover:text-[#E9E9EC]'
                }`}
              >
                <span className={isCurrent ? 'text-[#FF1F3D]' : 'text-[#8E8E96]'}>
                  0{i + 1}
                </span>
                <span className="whitespace-nowrap">{stage.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
