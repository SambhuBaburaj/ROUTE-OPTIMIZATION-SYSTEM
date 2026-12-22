import {
  BuildGraphOptions,
  GraphEdge,
  GraphRouteInput,
  RouteGraph,
} from '../interfaces';
import {
  calculateEffectiveCost,
  calculateEffectiveTravelTime,
} from '../utils/costCalculator';

const toIdString = (value: GraphRouteInput['_id']): string => value.toString();

export const routeToGraphEdge = (route: GraphRouteInput): GraphEdge => {
  const trafficMultiplier =
    typeof route.trafficMultiplier === 'number' ? route.trafficMultiplier : 1;

  const effectiveTravelTime =
    typeof route.effectiveTravelTime === 'number'
      ? route.effectiveTravelTime
      : calculateEffectiveTravelTime(route.travelTime, trafficMultiplier);

  const effectiveCost =
    typeof route.effectiveCost === 'number'
      ? route.effectiveCost
      : calculateEffectiveCost(
          route.distance,
          route.travelTime,
          route.fuelCost,
          trafficMultiplier,
        );

  return {
    routeId: toIdString(route._id),
    sourceHub: toIdString(route.sourceHub),
    destinationHub: toIdString(route.destinationHub),
    distance: route.distance,
    travelTime: route.travelTime,
    fuelCost: route.fuelCost,
    trafficMultiplier,
    effectiveTravelTime,
    effectiveCost,
    blocked: Boolean(route.blocked),
  };
};

/**
 * Builds a directed weighted adjacency list from route records.
 * Skips inactive routes always, and skips blocked routes unless includeBlocked is true.
 * Complexity: O(E)
 */
export const buildRouteGraph = (
  routes: GraphRouteInput[],
  options: BuildGraphOptions = {},
): RouteGraph => {
  const includeBlocked = Boolean(options.includeBlocked);
  const adjacency = new Map<string, GraphEdge[]>();
  const nodes = new Set<string>();
  const edges: GraphEdge[] = [];

  for (const route of routes) {
    if (route.isActive === false) {
      continue;
    }
    if (!includeBlocked && route.blocked) {
      continue;
    }

    const edge = routeToGraphEdge(route);
    nodes.add(edge.sourceHub);
    nodes.add(edge.destinationHub);
    edges.push(edge);

    const neighbors = adjacency.get(edge.sourceHub);
    if (neighbors) {
      neighbors.push(edge);
    } else {
      adjacency.set(edge.sourceHub, [edge]);
    }

    if (!adjacency.has(edge.destinationHub)) {
      adjacency.set(edge.destinationHub, []);
    }
  }

  return { adjacency, nodes, edges };
};
