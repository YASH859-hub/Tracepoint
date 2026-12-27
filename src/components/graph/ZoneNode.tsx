import type { Node, NodeProps } from '@xyflow/react';
import { ZONE_METADATA } from '../../data/seedGenerator';
import type { NetworkZone } from '../../types/security';

export interface ZoneNodeData extends Record<string, unknown> {
  zone: NetworkZone;
  width: number;
  height: number;
}

export type ZoneFlowNode = Node<ZoneNodeData, 'zoneBackdrop'>;

export function ZoneNode({ data }: NodeProps<ZoneFlowNode>) {
  const meta = ZONE_METADATA[data.zone];

  return (
    <div
      style={{ width: data.width, height: data.height }}
      className="pointer-events-none select-none border border-[#26262B] bg-[#0B0B0E]/65"
    >
      <div className="flex items-center justify-between border-b border-[#26262B] px-3 py-2">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#E9E9EC]">
          {meta.label}
        </span>
        <span className="font-mono text-[9px] text-[#8E8E96]">{meta.cidrHint}</span>
      </div>
    </div>
  );
}
