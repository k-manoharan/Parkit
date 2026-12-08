import { prisma } from '../database/prismaClient';

export type NavNodeType = 'GATE' | 'JUNCTION' | 'ZONE_ENTRY' | 'RAMP' | 'ELEVATOR' | 'SLOT';

export interface MapNode {
  id: string;
  label: string;
  type: NavNodeType;
  x: number; // 0..1000 canvas coordinate
  y: number; // 0..1000 canvas coordinate
  floor: number;
  zoneId?: number;
  gateId?: number;
  slotId?: number;
}

export interface MapEdge {
  from: string;
  to: string;
  distance: number; // meters
  directionHint?: string;
  floorChange?: boolean;
}

export interface MapZoneRect {
  zoneId: number;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  floor: number;
  color?: string;
}

export interface FacilityNavigationMap {
  width: number;
  height: number;
  nodes: MapNode[];
  edges: MapEdge[];
  zones: MapZoneRect[];
  updatedAt?: string;
}

export interface DirectionStep {
  stepNumber: number;
  instruction: string;
  distanceMeters: number;
  floor: number;
  isFloorChange: boolean;
  turnType: 'STRAIGHT' | 'LEFT' | 'RIGHT' | 'FLOOR_CHANGE' | 'ARRIVE' | 'START';
  fromNodeId: string;
  toNodeId: string;
}

export interface NavigationRouteResult {
  hasMapData: boolean;
  message?: string;
  map?: FacilityNavigationMap;
  startNode?: MapNode;
  targetNode?: MapNode;
  routeNodes: MapNode[];
  directions: DirectionStep[];
  totalDistanceMeters: number;
  estimatedWalkMinutes: number;
}

export class MapValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MapValidationError';
  }
}

export class NavigationService {
  static validateMap(map: FacilityNavigationMap): void {
    if (!map || !Array.isArray(map.nodes) || !Array.isArray(map.edges)) {
      throw new MapValidationError('Map must contain nodes and edges arrays');
    }

    const nodeIds = new Set<string>();
    for (const node of map.nodes) {
      if (!node.id || typeof node.id !== 'string') {
        throw new MapValidationError('Every node must have a valid string id');
      }
      if (nodeIds.has(node.id)) {
        throw new MapValidationError(`Duplicate node id: ${node.id}`);
      }
      if (typeof node.x !== 'number' || typeof node.y !== 'number' || node.x < 0 || node.y < 0) {
        throw new MapValidationError(`Node ${node.id} has invalid coordinates`);
      }
      nodeIds.add(node.id);
    }

    const edgeKeys = new Set<string>();
    for (const edge of map.edges) {
      if (!nodeIds.has(edge.from) || !nodeIds.has(edge.to)) {
        throw new MapValidationError(`Edge references unknown node: ${edge.from} -> ${edge.to}`);
      }
      if (edge.from === edge.to) {
        throw new MapValidationError(`Self-loop edge is not allowed on node: ${edge.from}`);
      }
      if (typeof edge.distance !== 'number' || edge.distance < 0) {
        throw new MapValidationError(`Edge ${edge.from} -> ${edge.to} has invalid distance`);
      }
      const key = [edge.from, edge.to].sort().join('::');
      if (edgeKeys.has(key)) {
        throw new MapValidationError(`Duplicate edge between ${edge.from} and ${edge.to}`);
      }
      edgeKeys.add(key);
    }
  }

  static async getFacilityMap(facilityId: number): Promise<FacilityNavigationMap | null> {
    const facility = await prisma.facility.findUnique({
      where: { facility_id: facilityId },
      select: { navigation_map: true },
    });
    if (!facility || !facility.navigation_map) return null;
    return facility.navigation_map as unknown as FacilityNavigationMap;
  }

  static async saveFacilityMap(facilityId: number, map: FacilityNavigationMap): Promise<FacilityNavigationMap> {
    this.validateMap(map);
    const payload: FacilityNavigationMap = {
      ...map,
      width: map.width || 1000,
      height: map.height || 600,
      updatedAt: new Date().toISOString(),
    };
    await prisma.facility.update({
      where: { facility_id: facilityId },
      data: { navigation_map: payload as any },
    });
    return payload;
  }

  static computeRoute(
    map: FacilityNavigationMap | null,
    startGateId: number | null | undefined,
    targetSlotId: number,
  ): NavigationRouteResult {
    if (!map || !map.nodes || map.nodes.length === 0) {
      return {
        hasMapData: false,
        message: 'Indoor navigation map is not configured for this facility yet.',
        routeNodes: [],
        directions: [],
        totalDistanceMeters: 0,
        estimatedWalkMinutes: 0,
      };
    }

    const targetNode = map.nodes.find((n) => n.type === 'SLOT' && n.slotId === targetSlotId);
    const startNode =
      (startGateId ? map.nodes.find((n) => n.type === 'GATE' && n.gateId === startGateId) : undefined) ||
      map.nodes.find((n) => n.type === 'GATE');

    if (!startNode || !targetNode) {
      return {
        hasMapData: true,
        map,
        startNode,
        targetNode,
        message: !targetNode
          ? 'Allocated slot is not yet positioned on the facility map.'
          : 'Entry gate is not yet positioned on the facility map.',
        routeNodes: [],
        directions: [],
        totalDistanceMeters: 0,
        estimatedWalkMinutes: 0,
      };
    }

    // Build undirected adjacency list
    const adj = new Map<string, Array<{ to: string; edge: MapEdge }>>();
    for (const node of map.nodes) adj.set(node.id, []);
    for (const edge of map.edges) {
      adj.get(edge.from)?.push({ to: edge.to, edge });
      adj.get(edge.to)?.push({ to: edge.from, edge });
    }

    // Dijkstra
    const dist = new Map<string, number>();
    const prev = new Map<string, { nodeId: string; edge: MapEdge } | null>();
    const visited = new Set<string>();

    for (const node of map.nodes) {
      dist.set(node.id, Infinity);
      prev.set(node.id, null);
    }
    dist.set(startNode.id, 0);

    while (visited.size < map.nodes.length) {
      let u: string | null = null;
      let best = Infinity;
      for (const [id, d] of dist.entries()) {
        if (!visited.has(id) && d < best) {
          best = d;
          u = id;
        }
      }
      if (!u || best === Infinity) break;
      if (u === targetNode.id) break;
      visited.add(u);

      for (const neighbor of adj.get(u) || []) {
        if (visited.has(neighbor.to)) continue;
        const alt = best + neighbor.edge.distance;
        if (alt < (dist.get(neighbor.to) ?? Infinity)) {
          dist.set(neighbor.to, alt);
          prev.set(neighbor.to, { nodeId: u, edge: neighbor.edge });
        }
      }
    }

    const totalDistance = dist.get(targetNode.id);
    if (totalDistance === undefined || totalDistance === Infinity) {
      return {
        hasMapData: true,
        map,
        startNode,
        targetNode,
        message: 'No connected path found between the entry gate and your allocated slot.',
        routeNodes: [],
        directions: [],
        totalDistanceMeters: 0,
        estimatedWalkMinutes: 0,
      };
    }

    // Reconstruct path
    const nodeMap = new Map(map.nodes.map((n) => [n.id, n]));
    const pathIds: string[] = [];
    const pathEdges: MapEdge[] = [];
    let curr: string | undefined = targetNode.id;
    while (curr) {
      pathIds.unshift(curr);
      const p = prev.get(curr);
      if (p) {
        pathEdges.unshift(p.edge);
        curr = p.nodeId;
      } else {
        curr = undefined;
      }
    }

    const routeNodes = pathIds.map((id) => nodeMap.get(id)!).filter(Boolean);
    const directions: DirectionStep[] = [];

    directions.push({
      stepNumber: 1,
      instruction: `Enter via ${startNode.label} (Floor ${startNode.floor})`,
      distanceMeters: 0,
      floor: startNode.floor,
      isFloorChange: false,
      turnType: 'START',
      fromNodeId: startNode.id,
      toNodeId: startNode.id,
    });

    for (let i = 0; i < pathEdges.length; i++) {
      const fromNode = routeNodes[i]!;
      const toNode = routeNodes[i + 1]!;
      const edge = pathEdges[i]!;
      const isFloorChange = Boolean(edge.floorChange) || fromNode.floor !== toNode.floor;
      const isLast = i === pathEdges.length - 1;

      let turnType: DirectionStep['turnType'] = 'STRAIGHT';
      if (isFloorChange) turnType = 'FLOOR_CHANGE';
      else if (isLast) turnType = 'ARRIVE';
      else if (edge.directionHint?.toLowerCase().includes('left')) turnType = 'LEFT';
      else if (edge.directionHint?.toLowerCase().includes('right')) turnType = 'RIGHT';

      const instruction = edge.directionHint
        ? `${edge.directionHint} to ${toNode.label} (${Math.round(edge.distance)}m)`
        : isFloorChange
          ? `Take ${toNode.type === 'ELEVATOR' ? 'elevator' : 'ramp'} to Floor ${toNode.floor} (${toNode.label})`
          : isLast
            ? `Arrive at your allocated slot ${toNode.label} (${Math.round(edge.distance)}m)`
            : `Proceed to ${toNode.label} (${Math.round(edge.distance)}m)`;

      directions.push({
        stepNumber: directions.length + 1,
        instruction,
        distanceMeters: Math.round(edge.distance),
        floor: toNode.floor,
        isFloorChange,
        turnType,
        fromNodeId: fromNode.id,
        toNodeId: toNode.id,
      });
    }

    return {
      hasMapData: true,
      map,
      startNode,
      targetNode,
      routeNodes,
      directions,
      totalDistanceMeters: Math.round(totalDistance),
      estimatedWalkMinutes: Math.max(1, Math.ceil(totalDistance / 60)),
    };
  }
}
