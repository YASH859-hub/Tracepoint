import { useMemo } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react';
import type { ComputedTopologyLayout } from '../../services/layoutEngine';
import type { GraphEdge, GraphNode, Incident } from '../../types/security';
import { ZoneNode, type ZoneFlowNode } from './ZoneNode';
import { AssetNode, type AssetFlowNode, type NodeAttackState } from './AssetNode';
import {
  EvidenceEdge,
  type EdgeAttackClassification,
  type EvidenceFlowEdge,
} from './EvidenceEdge';

const nodeTypes = {
  zoneBackdrop: ZoneNode,
  assetNode: AssetNode,
};

const edgeTypes = {
  evidenceEdge: EvidenceEdge,
};

function classifyEdgeFromData(edge: GraphEdge): EdgeAttackClassification {
  if (!edge.incidentId) return 'normal';
  if (edge.basis === 'observed' && edge.suspectedPath) return 'attacked';
  return 'suspected';
}

interface TopologyCanvasProps {
  incident: Incident;
  layout: ComputedTopologyLayout;
  cutoffTimestamp?: string;
  searchQuery?: string;
  showAttackOnly?: boolean;
  selectedNodeId?: string | null;
  selectedEdgeId?: string | null;
  onSelectNode?: (nodeId: string) => void;
  onSelectEdge?: (edgeId: string) => void;
  onPaneClick?: () => void;
  showMiniMap?: boolean;
  showLegend?: boolean;
  compact?: boolean;
  removedEdgeIds?: Set<string>;
  weakenedEdgeIds?: Set<string>;
  containedNodeIds?: Set<string>;
  heightClass?: string;
  ariaLabel?: string;
}

export function TopologyCanvas({
  incident,
  layout,
  cutoffTimestamp,
  searchQuery = '',
  showAttackOnly = false,
  selectedNodeId = null,
  selectedEdgeId = null,
  onSelectNode,
  onSelectEdge,
  onPaneClick,
  showMiniMap = true,
  showLegend = true,
  compact = false,
  removedEdgeIds,
  weakenedEdgeIds,
  containedNodeIds,
  heightClass = 'h-[500px]',
  ariaLabel = 'Enterprise network attack path graph',
}: TopologyCanvasProps) {
  const q = searchQuery.trim().toLowerCase();
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const { flowNodes, flowEdges } = useMemo(() => {
    // Derive active incident edges up to cutoffTimestamp from event data
    const visibleEdges = incident.edges.filter((e) => {
      const cls = classifyEdgeFromData(e);
      if (showAttackOnly && cls === 'normal') return false;
      if (e.incidentId && cutoffTimestamp && e.firstSeen > cutoffTimestamp) return false;
      return true;
    });

    // Derive each node's attack state purely from its active edges (never hardcoded)
    const nodeAttackStateMap = new Map<string, NodeAttackState>();
    const activeIncidentNodeIds = new Set<string>();

    for (const e of visibleEdges) {
      const cls = classifyEdgeFromData(e);
      if (cls === 'normal') continue;
      activeIncidentNodeIds.add(e.source);
      activeIncidentNodeIds.add(e.target);

      for (const nid of [e.source, e.target]) {
        const prev = nodeAttackStateMap.get(nid) ?? 'normal';
        if (cls === 'attacked') {
          nodeAttackStateMap.set(nid, 'attacked');
        } else if (cls === 'suspected' && prev === 'normal') {
          nodeAttackStateMap.set(nid, 'suspected');
        }
      }
    }

    const zoneFlowNodes: ZoneFlowNode[] = layout.zoneBoxes.map((zb) => ({
      id: `zone-${zb.zone}`,
      type: 'zoneBackdrop',
      position: { x: zb.x, y: zb.y },
      data: {
        zone: zb.zone,
        width: zb.width,
        height: zb.height,
      },
      draggable: false,
      selectable: false,
      focusable: false,
      zIndex: -10,
    }));

    const assetFlowNodes: AssetFlowNode[] = incident.nodes
      .filter((gn) => {
        if (!showAttackOnly) return true;
        return nodeAttackStateMap.has(gn.id) || gn.roleInIncident !== 'background';
      })
      .map((gn: GraphNode) => {
        const pos = layout.nodePositions[gn.id] ?? { x: 0, y: 0 };
        const attackState = nodeAttackStateMap.get(gn.id) ?? 'normal';
        const isNormal = attackState === 'normal';
        const searchMatched =
          Boolean(q) &&
          `${gn.label} ${gn.ip} ${gn.zone} ${gn.identityNames.join(' ')}`
            .toLowerCase()
            .includes(q);
        const activeAtTime =
          isNormal || !cutoffTimestamp || activeIncidentNodeIds.has(gn.id);

        const dimmed = q ? !searchMatched : isNormal && !showAttackOnly;

        return {
          id: gn.id,
          type: 'assetNode',
          position: pos,
          draggable: false,
          selectable: true,
          zIndex: attackState === 'attacked' ? 6 : 4,
          data: {
            graphNode: gn,
            attackState,
            dimmed,
            selectedInDrawer: selectedNodeId === gn.id,
            searchMatched,
            contained: Boolean(containedNodeIds?.has(gn.id)),
            activeAtTime,
            onSelect: (id: string) => onSelectNode?.(id),
          },
        };
      });

    const visibleNodeIds = new Set(assetFlowNodes.map((n) => n.id));
    const evidenceFlowEdges: EvidenceFlowEdge[] = visibleEdges
      .filter((e) => visibleNodeIds.has(e.source) && visibleNodeIds.has(e.target))
      .map((edge) => {
        const classification = classifyEdgeFromData(edge);
        const simState = removedEdgeIds?.has(edge.id)
          ? 'severed'
          : weakenedEdgeIds?.has(edge.id)
          ? 'weakened'
          : undefined;
        const dimmed =
          classification === 'normal' ||
          (Boolean(q) && !`${edge.label} ${edge.protocol}`.toLowerCase().includes(q));

        const strokeColor =
          simState === 'severed'
            ? '#4ADE80'
            : simState === 'weakened'
            ? '#FF4A0A'
            : classification === 'attacked' || classification === 'suspected'
            ? '#FF1F3D'
            : '#3A3A44';

        return {
          id: edge.id,
          source: edge.source,
          target: edge.target,
          type: 'evidenceEdge',
          zIndex: classification === 'attacked' ? 5 : classification === 'suspected' ? 3 : 1,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: strokeColor,
            width: classification === 'attacked' ? 14 : 11,
            height: classification === 'attacked' ? 14 : 11,
          },
          data: {
            graphEdge: edge,
            classification,
            dimmed: dimmed && !simState,
            selectedInDrawer: selectedEdgeId === edge.id,
            simState,
            reducedMotion,
            onSelect: (id: string) => onSelectEdge?.(id),
          },
        };
      });

    return {
      flowNodes: [...zoneFlowNodes, ...assetFlowNodes] as Node[],
      flowEdges: evidenceFlowEdges as Edge[],
    };
  }, [
    incident,
    layout,
    cutoffTimestamp,
    q,
    showAttackOnly,
    selectedNodeId,
    selectedEdgeId,
    containedNodeIds,
    removedEdgeIds,
    weakenedEdgeIds,
    reducedMotion,
    onSelectNode,
    onSelectEdge,
  ]);

  return (
    <div
      className={`relative w-full overflow-hidden border border-[#26262B] bg-[#08080A] ${heightClass}`}
      aria-label={ariaLabel}
    >
      {/* Shared lightweight SVG glow filter strictly for Attacked edges (4 GB VRAM safe) */}
      <svg className="pointer-events-none absolute h-0 w-0" aria-hidden="true">
        <defs>
          <filter id="tp-attack-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
      </svg>

      <ReactFlow
        nodes={flowNodes}
        edges={flowEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        fitView
        fitViewOptions={{ padding: compact ? 0.08 : 0.06, includeHiddenNodes: false }}
        minZoom={0.28}
        maxZoom={1.7}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={true}
        onPaneClick={onPaneClick}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={24} size={1} color="#1C1C22" />
        <Controls showInteractive={false} position="bottom-left" />
        {showMiniMap && (
          <MiniMap
            pannable
            zoomable
            position="bottom-right"
            nodeColor={(n) => {
              if (n.type === 'zoneBackdrop') return 'transparent';
              const d = n.data as AssetFlowNode['data'];
              if (!d) return '#26262B';
              if (d.contained) return '#4ADE80';
              if (d.attackState === 'attacked') return '#FF1F3D';
              if (d.attackState === 'suspected') return '#FF4A0A';
              return '#26262B';
            }}
          />
        )}
      </ReactFlow>

      {/* Accessible Legend */}
      {showLegend && (
        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-3.5 border border-[#26262B] bg-[#08080A]/92 px-3 py-1.5 font-mono text-[10px] text-[#E9E9EC]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-[3px] w-4 bg-[#FF1F3D]" aria-hidden="true" />
            Attacked (solid + pulse)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-4 border-t-2 border-dashed border-[#FF1F3D]" aria-hidden="true" />
            Suspected (dashed)
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#8E8E96]">
            <span className="inline-block h-[1px] w-4 bg-[#4A4A55]" aria-hidden="true" />
            Not attacked
          </span>
          {containedNodeIds && containedNodeIds.size > 0 && (
            <span className="inline-flex items-center gap-1.5 text-[#4ADE80]">
              <span className="inline-block w-4 border-t-2 border-dotted border-[#4ADE80]" aria-hidden="true" />
              Blocked
            </span>
          )}
        </div>
      )}
    </div>
  );
}
