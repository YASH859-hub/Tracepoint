import ELK from 'elkjs/lib/elk.bundled.js';
import type { GraphEdge, GraphNode, NetworkZone } from '../types/security';

export interface ZoneBox {
  zone: NetworkZone;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ComputedTopologyLayout {
  nodePositions: Record<string, { x: number; y: number }>;
  zoneBoxes: ZoneBox[];
  usedElk: boolean;
}

export const NODE_WIDTH = 178;
export const NODE_HEIGHT = 76;

const ZONE_ORDER: NetworkZone[] = [
  'external',
  'identity',
  'workstations',
  'servers',
  'cloud',
  'database',
];

const ZONE_WIDTH = 226;
const ZONE_GAP_X = 48;
const ZONE_PAD_X = 24;
const ZONE_TOP_HEADER = 56;
const ZONE_PAD_BOTTOM = 24;
const MIN_ZONE_HEIGHT = 440;

/**
 * Computes fixed enterprise-zone topology positions using elkjs for vertical intra-zone ordering
 * and deterministic fallback positions so nodes NEVER jump around during Attack Time Machine replay.
 */
export async function computeEnterpriseTopologyLayout(
  nodes: GraphNode[],
  edges: GraphEdge[]
): Promise<ComputedTopologyLayout> {
  const byZone = new Map<NetworkZone, GraphNode[]>();
  for (const z of ZONE_ORDER) byZone.set(z, []);
  for (const n of nodes) {
    byZone.get(n.zone)?.push(n);
  }

  // Run elkjs per-zone / layered refinement inside an offline-safe try/catch
  let usedElk = false;
  const nodePositions: Record<string, { x: number; y: number }> = {};
  const zoneBoxes: ZoneBox[] = [];

  try {
    const elk = new ELK();
    const elkChildren = nodes.map((n) => ({
      id: n.id,
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
      layoutOptions: {
        'elk.partitioning.partition': String(ZONE_ORDER.indexOf(n.zone)),
      },
    }));

    const elkEdges = edges.map((e) => ({
      id: e.id,
      sources: [e.source],
      targets: [e.target],
    }));

    const graph = await elk.layout({
      id: 'tracepoint-topology',
      layoutOptions: {
        'elk.algorithm': 'layered',
        'elk.direction': 'RIGHT',
        'elk.partitioning.activate': 'true',
        'elk.spacing.nodeNode': '28',
        'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
      },
      children: elkChildren,
      edges: elkEdges,
    });

    // Use ELK's crossing-minimized vertical ordering while anchoring each node cleanly inside its zone column
    const elkYMap = new Map<string, number>();
    for (const child of graph.children ?? []) {
      elkYMap.set(child.id, child.y ?? 0);
    }

    for (const z of ZONE_ORDER) {
      const zNodes = byZone.get(z) ?? [];
      zNodes.sort((a, b) => (elkYMap.get(a.id) ?? 0) - (elkYMap.get(b.id) ?? 0));
    }
    usedElk = true;
  } catch {
    // Deterministic priority sort fallback if ELK cannot execute in a constrained runtime
    const roleWeight: Record<GraphNode['roleInIncident'], number> = {
      origin: 0,
      primary: 1,
      target: 2,
      secondary: 3,
      background: 4,
    };
    for (const z of ZONE_ORDER) {
      const zNodes = byZone.get(z) ?? [];
      zNodes.sort((a, b) => roleWeight[a.roleInIncident] - roleWeight[b.roleInIncident]);
    }
  }

  // Compute clean zone swimlanes with generous branching space and subtle vertical stagger
  const maxRows = Math.max(...ZONE_ORDER.map((z) => byZone.get(z)?.length ?? 0), 3);
  const rowStep = NODE_HEIGHT + 44;
  const totalHeight = Math.max(MIN_ZONE_HEIGHT, ZONE_TOP_HEADER + maxRows * rowStep + ZONE_PAD_BOTTOM);

  ZONE_ORDER.forEach((zone, zoneIdx) => {
    const x = zoneIdx * (ZONE_WIDTH + ZONE_GAP_X);
    const zNodes = byZone.get(zone) ?? [];
    zoneBoxes.push({
      zone,
      x,
      y: 0,
      width: ZONE_WIDTH,
      height: totalHeight,
    });

    const contentHeight = zNodes.length * NODE_HEIGHT + Math.max(0, zNodes.length - 1) * 44;
    const startY = ZONE_TOP_HEADER + Math.max(12, (totalHeight - ZONE_TOP_HEADER - contentHeight - ZONE_PAD_BOTTOM) / 2);

    zNodes.forEach((node, idx) => {
      nodePositions[node.id] = {
        x: x + ZONE_PAD_X,
        y: Math.round(startY + idx * rowStep),
      };
    });
  });

  return { nodePositions, zoneBoxes, usedElk };
}
