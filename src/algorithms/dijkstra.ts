import {
  GraphEdge,
  GraphRouteInput,
  RouteGraph,
  ShortestPathOptions,
  ShortestPathResult,
} from '../interfaces';
import { buildRouteGraph } from './graph';
import { createPriorityQueue } from './priorityQueue';

interface HeapNode {
  hubId: string;
  cost: number;
}

const roundToTwo = (value: number): number => Math.round(value * 100) / 100;

const createEmptyPathResult = (): ShortestPathResult => ({
  found: false,
  pathHubIds: [],
  routeIds: [],
  totalCost: Infinity,
  totalDistance: 0,
  totalTravelTime: 0,
  totalFuelCost: 0,
  edges: [],
});

/**
 * Shortest delivery path between two hubs using Dijkstra's algorithm with a Min-Heap.
 * Automatically ignores blocked routes and supports excluding specific routes/hubs.
 * Complexity: O((V + E) log V)
 */
export const findShortestPath = (
  graph: RouteGraph,
  sourceHubId: string,
  destinationHubId: string,
  options: ShortestPathOptions = {},
): ShortestPathResult => {
  const excludedRouteIds = options.excludedRouteIds;
  const excludedHubIds = options.excludedHubIds;

  if (excludedHubIds?.has(sourceHubId) || excludedHubIds?.has(destinationHubId)) {
    return createEmptyPathResult();
  }

  if (sourceHubId === destinationHubId) {
    return {
      found: true,
      pathHubIds: [sourceHubId],
      routeIds: [],
      totalCost: 0,
      totalDistance: 0,
      totalTravelTime: 0,
      totalFuelCost: 0,
      edges: [],
    };
  }

  if (!graph.nodes.has(sourceHubId) || !graph.nodes.has(destinationHubId)) {
    return createEmptyPathResult();
  }

  const distances = new Map<string, number>();
  const previousHub = new Map<string, string>();
  const previousEdge = new Map<string, GraphEdge>();
  const visited = new Set<string>();

  const minHeap = createPriorityQueue<HeapNode>((a, b) => a.cost - b.cost);

  distances.set(sourceHubId, 0);
  minHeap.push({ hubId: sourceHubId, cost: 0 });

  while (!minHeap.isEmpty()) {
    const current = minHeap.pop() as HeapNode;

    if (visited.has(current.hubId)) {
      continue;
    }
    visited.add(current.hubId);

    if (current.hubId === destinationHubId) {
      break;
    }

    const neighbors = graph.adjacency.get(current.hubId) ?? [];

    for (const edge of neighbors) {
      if (edge.blocked) {
        continue;
      }
      if (excludedRouteIds?.has(edge.routeId)) {
        continue;
      }
      if (excludedHubIds?.has(edge.destinationHub)) {
        continue;
      }
      if (edge.effectiveCost < 0) {
        throw new Error(
          `Dijkstra requires non-negative edge weights (route ${edge.routeId} has cost ${edge.effectiveCost})`,
        );
      }
      if (visited.has(edge.destinationHub)) {
        continue;
      }

      const candidateCost = current.cost + edge.effectiveCost;
      const knownCost = distances.get(edge.destinationHub) ?? Infinity;

      if (candidateCost < knownCost) {
        distances.set(edge.destinationHub, candidateCost);
        previousHub.set(edge.destinationHub, current.hubId);
        previousEdge.set(edge.destinationHub, edge);
        minHeap.push({ hubId: edge.destinationHub, cost: candidateCost });
      }
    }
  }

  const finalCost = distances.get(destinationHubId);
  if (finalCost === undefined) {
    return createEmptyPathResult();
  }

  // Reconstruct path from destination back to source
  const pathHubIds: string[] = [];
  const edges: GraphEdge[] = [];
  let cursor: string | undefined = destinationHubId;

  while (cursor !== undefined) {
    pathHubIds.push(cursor);
    const edge = previousEdge.get(cursor);
    if (edge) {
      edges.push(edge);
    }
    cursor = previousHub.get(cursor);
  }

  pathHubIds.reverse();
  edges.reverse();

  const routeIds = edges.map((edge) => edge.routeId);
  const totalDistance = roundToTwo(edges.reduce((sum, edge) => sum + edge.distance, 0));
  const totalTravelTime = roundToTwo(
    edges.reduce((sum, edge) => sum + edge.effectiveTravelTime, 0),
  );
  const totalFuelCost = roundToTwo(edges.reduce((sum, edge) => sum + edge.fuelCost, 0));

  return {
    found: true,
    pathHubIds,
    routeIds,
    totalCost: roundToTwo(finalCost),
    totalDistance,
    totalTravelTime,
    totalFuelCost,
    edges,
  };
};

export const findShortestPathFromRoutes = (
  routes: GraphRouteInput[],
  sourceHubId: string,
  destinationHubId: string,
): ShortestPathResult => {
  const graph = buildRouteGraph(routes, { includeBlocked: false });
  return findShortestPath(graph, sourceHubId, destinationHubId);
};
