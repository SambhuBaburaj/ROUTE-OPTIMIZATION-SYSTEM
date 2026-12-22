import {
  GraphRouteInput,
  KShortestPathsResult,
  RouteGraph,
  ShortestPathResult,
  TopRouteItem,
} from '../interfaces';
import { findShortestPath } from './dijkstra';
import { routeToGraphEdge } from './graph';
import { createPriorityQueue } from './priorityQueue';

/**
 * Compares two routes by speed (effectiveTravelTime ascending, then effectiveCost ascending).
 * Returns > 0 if `a` is slower (worse) than `b`.
 */
const compareRouteSpeed = (a: TopRouteItem, b: TopRouteItem): number => {
  if (a.effectiveTravelTime !== b.effectiveTravelTime) {
    return a.effectiveTravelTime - b.effectiveTravelTime;
  }
  return a.effectiveCost - b.effectiveCost;
};

/**
 * Finds the Top-K fastest active (non-blocked) direct routes using a bounded Max-Heap of size K.
 * Keeping only the K best candidates gives O(E log K) time and O(K) memory instead of O(E log E).
 */
export const findTopKFastestRoutes = (
  routes: GraphRouteInput[],
  k = 5,
): TopRouteItem[] => {
  const limit = Math.floor(k);
  if (limit <= 0 || routes.length === 0) {
    return [];
  }

  // Max-Heap: the slowest route among the current Top-K sits at the root for O(1) comparison.
  const maxHeap = createPriorityQueue<TopRouteItem>((a, b) => compareRouteSpeed(b, a));

  for (const route of routes) {
    if (route.isActive === false || route.blocked) {
      continue;
    }

    const edge = routeToGraphEdge(route);
    const candidate: TopRouteItem = {
      routeId: edge.routeId,
      sourceHub: edge.sourceHub,
      destinationHub: edge.destinationHub,
      distance: edge.distance,
      travelTime: edge.travelTime,
      fuelCost: edge.fuelCost,
      trafficMultiplier: edge.trafficMultiplier,
      effectiveTravelTime: edge.effectiveTravelTime,
      effectiveCost: edge.effectiveCost,
    };

    if (maxHeap.size() < limit) {
      maxHeap.push(candidate);
    } else {
      const slowestInTopK = maxHeap.peek() as TopRouteItem;
      if (compareRouteSpeed(candidate, slowestInTopK) < 0) {
        maxHeap.pop();
        maxHeap.push(candidate);
      }
    }
  }

  const results: TopRouteItem[] = [];
  while (!maxHeap.isEmpty()) {
    results.push(maxHeap.pop() as TopRouteItem);
  }

  results.reverse(); // fastest first
  return results;
};

const pathKey = (pathHubIds: string[]): string => pathHubIds.join('->');

/**
 * Optional K-shortest loopless paths between two hubs using Yen's algorithm + Min-Heap.
 */
export const findKShortestPaths = (
  graph: RouteGraph,
  sourceHubId: string,
  destinationHubId: string,
  k = 5,
): KShortestPathsResult => {
  const limit = Math.floor(k);
  if (limit <= 0) {
    return { found: false, paths: [] };
  }

  const firstPath = findShortestPath(graph, sourceHubId, destinationHubId);
  if (!firstPath.found) {
    return { found: false, paths: [] };
  }

  const acceptedPaths: ShortestPathResult[] = [firstPath];
  const candidateHeap = createPriorityQueue<ShortestPathResult>(
    (a, b) => a.totalCost - b.totalCost,
  );
  const queuedKeys = new Set<string>();

  for (let pathIndex = 1; pathIndex < limit; pathIndex += 1) {
    const previousPath = acceptedPaths[pathIndex - 1];

    for (let spurIndex = 0; spurIndex < previousPath.pathHubIds.length - 1; spurIndex += 1) {
      const spurNode = previousPath.pathHubIds[spurIndex];
      const rootHubs = previousPath.pathHubIds.slice(0, spurIndex + 1);
      const rootEdges = previousPath.edges.slice(0, spurIndex);
      const rootKey = pathKey(rootHubs);

      const excludedRouteIds = new Set<string>();
      for (const accepted of acceptedPaths) {
        if (
          accepted.pathHubIds.length > spurIndex + 1 &&
          pathKey(accepted.pathHubIds.slice(0, spurIndex + 1)) === rootKey
        ) {
          excludedRouteIds.add(accepted.routeIds[spurIndex]);
        }
      }

      const excludedHubIds = new Set<string>(rootHubs.slice(0, -1));
      const spurPath = findShortestPath(graph, spurNode, destinationHubId, {
        excludedRouteIds,
        excludedHubIds,
      });

      if (!spurPath.found) {
        continue;
      }

      const combinedEdges = [...rootEdges, ...spurPath.edges];
      const combinedHubs = [...rootHubs.slice(0, -1), ...spurPath.pathHubIds];
      const key = pathKey(combinedHubs);

      if (queuedKeys.has(key)) {
        continue;
      }
      queuedKeys.add(key);

      const roundToTwo = (value: number): number => Math.round(value * 100) / 100;
      candidateHeap.push({
        found: true,
        pathHubIds: combinedHubs,
        routeIds: combinedEdges.map((edge) => edge.routeId),
        totalCost: roundToTwo(combinedEdges.reduce((sum, edge) => sum + edge.effectiveCost, 0)),
        totalDistance: roundToTwo(combinedEdges.reduce((sum, edge) => sum + edge.distance, 0)),
        totalTravelTime: roundToTwo(
          combinedEdges.reduce((sum, edge) => sum + edge.effectiveTravelTime, 0),
        ),
        totalFuelCost: roundToTwo(combinedEdges.reduce((sum, edge) => sum + edge.fuelCost, 0)),
        edges: combinedEdges,
      });
    }

    const nextBest = candidateHeap.pop();
    if (!nextBest) {
      break;
    }

    acceptedPaths.push(nextBest);
  }

  return {
    found: true,
    paths: acceptedPaths,
  };
};
