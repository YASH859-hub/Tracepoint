import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import {
  Cloud,
  Database,
  Globe,
  HardDrive,
  KeyRound,
  Laptop,
  Lock,
  Server,
  ShieldAlert,
} from 'lucide-react';
import type { GraphNode } from '../../types/security';

export type NodeAttackState = 'attacked' | 'suspected' | 'normal';

export interface AssetNodeData extends Record<string, unknown> {
  graphNode: GraphNode;
  attackState: NodeAttackState;
  dimmed: boolean;
  selectedInDrawer: boolean;
  searchMatched: boolean;
  contained: boolean;
  activeAtTime: boolean;
  onSelect: (nodeId: string) => void;
}

export type AssetFlowNode = Node<AssetNodeData, 'assetNode'>;

function getKindIcon(kind: GraphNode['kind']) {
  switch (kind) {
    case 'external_host':
      return Globe;
    case 'idp':
    case 'directory':
      return KeyRound;
    case 'workstation':
      return Laptop;
    case 'server':
      return Server;
    case 'cloud_gateway':
      return Cloud;
    case 'cloud_storage':
      return HardDrive;
    case 'database':
      return Database;
  }
}

export function AssetNode({ data }: NodeProps<AssetFlowNode>) {
  const {
    graphNode,
    attackState,
    dimmed,
    selectedInDrawer,
    searchMatched,
    contained,
    activeAtTime,
    onSelect,
  } = data;
  const Icon = getKindIcon(graphNode.kind);

  const isAttacked = attackState === 'attacked' && activeAtTime && !contained;
  const isSuspected = attackState === 'suspected' && activeAtTime && !contained;

  const borderColor = selectedInDrawer
    ? 'border-[#FF4A0A]'
    : contained
    ? 'border-[#4ADE80]'
    : searchMatched
    ? 'border-[#FF4A0A]'
    : isAttacked
    ? 'border-[#FF1F3D]'
    : isSuspected
    ? 'border-[#FF1F3D]/70 border-dashed'
    : 'border-[#26262B]';

  const ringClass = selectedInDrawer
    ? 'ring-1 ring-[#FF4A0A]'
    : searchMatched
    ? 'ring-1 ring-[#FF4A0A]/70'
    : '';

  const iconColor = contained
    ? 'text-[#4ADE80]'
    : isAttacked || isSuspected
    ? 'text-[#FF1F3D]'
    : 'text-[#8E8E96]';

  const statusText = contained
    ? 'Contained'
    : isAttacked
    ? 'Attacked'
    : isSuspected
    ? 'Suspected'
    : 'Not attacked';

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${graphNode.label}, ${graphNode.ip}, status ${statusText}`}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(graphNode.id);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onSelect(graphNode.id);
        }
      }}
      className={`group relative flex h-[76px] w-[178px] cursor-pointer flex-col justify-between border bg-[#111114] px-2.5 py-2 transition-opacity duration-150 ${borderColor} ${ringClass} ${
        dimmed ? 'opacity-25 hover:opacity-75' : !activeAtTime ? 'opacity-35 hover:opacity-75' : 'opacity-100'
      }`}
    >
      {/* Pulsing outer ring strictly on actively Attacked nodes (compositor-only opacity/transform) */}
      {isAttacked && !dimmed && (
        <span
          aria-hidden="true"
          className="tp-node-pulse-ring pointer-events-none absolute -inset-[4px] border border-[#FF1F3D]"
        />
      )}

      <Handle
        type="target"
        position={Position.Left}
        className="!h-1.5 !w-1.5 !rounded-none !border-[#08080A] !bg-[#383840]"
      />
      <Handle
        type="source"
        position={Position.Right}
        className="!h-1.5 !w-1.5 !rounded-none !border-[#08080A] !bg-[#383840]"
      />

      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <Icon className={`h-3.5 w-3.5 shrink-0 ${iconColor}`} aria-hidden="true" />
          <span className="truncate font-mono text-[11px] font-semibold text-[#E9E9EC]">
            {graphNode.label}
          </span>
        </div>
        {contained ? (
          <Lock className="h-3 w-3 shrink-0 text-[#4ADE80]" aria-label="Contained" />
        ) : isAttacked ? (
          <ShieldAlert className="h-3 w-3 shrink-0 text-[#FF1F3D]" aria-hidden="true" />
        ) : null}
      </div>

      <div className="font-mono text-[10px] tabular-nums text-[#8E8E96]">
        {graphNode.ip}
      </div>

      <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.04em]">
        <span
          className={
            contained
              ? 'text-[#4ADE80]'
              : isAttacked
              ? 'font-semibold text-[#FF1F3D]'
              : isSuspected
              ? 'text-[#FF1F3D]/85'
              : 'text-[#8E8E96]'
          }
        >
          {statusText}
        </span>
        <span className="tabular-nums text-[#8E8E96]">
          C:{Math.round(graphNode.criticality * 100)}
        </span>
      </div>
    </div>
  );
}
