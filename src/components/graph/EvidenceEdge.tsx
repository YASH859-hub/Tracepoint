import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type Edge,
  type EdgeProps,
} from '@xyflow/react';
import type { GraphEdge } from '../../types/security';

export type EdgeAttackClassification = 'attacked' | 'suspected' | 'normal';

export interface EvidenceEdgeData extends Record<string, unknown> {
  graphEdge: GraphEdge;
  classification: EdgeAttackClassification;
  dimmed: boolean;
  selectedInDrawer: boolean;
  simState?: 'severed' | 'weakened' | 'residual';
  reducedMotion?: boolean;
  onSelect: (edgeId: string) => void;
}

export type EvidenceFlowEdge = Edge<EvidenceEdgeData, 'evidenceEdge'>;

export function EvidenceEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  markerEnd,
}: EdgeProps<EvidenceFlowEdge>) {
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    curvature: 0.24,
  });

  if (!data) return null;
  const { graphEdge, classification, dimmed, selectedInDrawer, simState, reducedMotion, onSelect } =
    data;

  const isSevered = simState === 'severed';
  const isWeakened = simState === 'weakened';
  const isAttacked = classification === 'attacked' && !isSevered && !isWeakened;
  const isSuspected = classification === 'suspected' && !isSevered && !isWeakened;

  // Visual system per requirements:
  // Attacked: thick red (#FF1F3D) + strong outer SVG glow + moving particles + "Attacked" label
  // Suspected: dashed red + soft glow + "Suspected" label
  // Not attacked: thin grey (#383840), faint, no animation
  let stroke = '#383840';
  let strokeWidth = selectedInDrawer ? 2 : 1.1;
  let extraClass = '';
  let dashArray: string | undefined;

  if (isSevered) {
    stroke = '#4ADE80';
    strokeWidth = 1.6;
    dashArray = '3 5';
  } else if (isWeakened) {
    stroke = '#FF4A0A';
    strokeWidth = 2;
    dashArray = '5 4';
  } else if (isAttacked) {
    stroke = '#FF1F3D';
    strokeWidth = selectedInDrawer ? 4 : 3;
    extraClass = dimmed ? '' : 'tp-edge-attacked-glow';
  } else if (isSuspected) {
    stroke = '#FF1F3D';
    strokeWidth = selectedInDrawer ? 2.8 : 1.9;
    dashArray = '7 5';
    extraClass = dimmed ? '' : 'tp-edge-suspected-dash';
  } else {
    stroke = selectedInDrawer ? '#E9E9EC' : '#3A3A44';
    strokeWidth = selectedInDrawer ? 2 : 1.1;
  }

  const opacity = isSevered ? 0.55 : dimmed ? 0.16 : isAttacked ? 1 : isSuspected ? 0.85 : 0.45;
  const showLabel =
    !dimmed && (isAttacked || isSuspected || selectedInDrawer || Boolean(simState));

  const tagText = isSevered
    ? 'Blocked'
    : isWeakened
    ? 'Weakened'
    : isAttacked
    ? 'Attacked'
    : isSuspected
    ? 'Suspected'
    : '';

  return (
    <g
      style={{ opacity }}
      className="cursor-pointer"
      onClick={(e) => {
        e.stopPropagation();
        onSelect(id);
      }}
    >
      {/* Invisible wide hit target for easy edge selection */}
      <path d={edgePath} fill="none" stroke="transparent" strokeWidth={18} />

      {/* Main stroke */}
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        className={extraClass}
        style={{
          stroke,
          strokeWidth,
          strokeDasharray: dashArray,
        }}
      />

      {/* Moving attack particles strictly along Attacked edges (paused under reduced motion) */}
      {isAttacked && !dimmed && !reducedMotion && (
        <>
          <circle r="3" fill="#FFECEF">
            <animateMotion dur="2s" repeatCount="indefinite" path={edgePath} />
          </circle>
          <circle r="2.2" fill="#FF1F3D">
            <animateMotion dur="2s" begin="1s" repeatCount="indefinite" path={edgePath} />
          </circle>
        </>
      )}

      {showLabel && (
        <EdgeLabelRenderer>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(id);
            }}
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
            }}
            className={`absolute flex items-center gap-1 border px-1.5 py-0.5 font-mono text-[9px] whitespace-nowrap transition-colors ${
              isSevered
                ? 'border-[#4ADE80]/60 bg-[#08080A]/95 text-[#4ADE80]'
                : isWeakened
                ? 'border-[#FF4A0A]/60 bg-[#08080A]/95 text-[#FF4A0A]'
                : selectedInDrawer
                ? 'border-[#FF4A0A] bg-[#111114] text-[#FF4A0A]'
                : isAttacked
                ? 'border-[#FF1F3D] bg-[#08080A]/95 text-[#E9E9EC]'
                : isSuspected
                ? 'border-[#FF1F3D]/60 border-dashed bg-[#08080A]/95 text-[#E9E9EC]'
                : 'border-[#26262B] bg-[#08080A]/95 text-[#8E8E96]'
            }`}
          >
            {tagText && (
              <span
                className={`font-semibold uppercase tracking-[0.04em] ${
                  isSevered
                    ? 'text-[#4ADE80]'
                    : isWeakened
                    ? 'text-[#FF4A0A]'
                    : 'text-[#FF1F3D]'
                }`}
              >
                {tagText}
              </span>
            )}
            <span className={isSevered ? 'line-through opacity-75' : 'text-[#8E8E96]'}>
              {graphEdge.label}
            </span>
          </button>
        </EdgeLabelRenderer>
      )}
    </g>
  );
}
