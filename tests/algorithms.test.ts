import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildRouteGraph,
  createPriorityQueue,
  detectCycles,
  findKShortestPaths,
  findShortestPath,
  findShortestPathFromRoutes,
  findTopKFastestRoutes,
} from '../src/algorithms';
import { GraphRouteInput } from '../src/interfaces';
import { calculateEffectiveCost } from '../src/utils/costCalculator';

const makeRoute = (
  id: string,
  sourceHub: string,
  destinationHub: string,
  distance: number,
  travelTime: number,
  fuelCost: number,
  overrides: Partial<GraphRouteInput> = {},
): GraphRouteInput => ({
  _id: id,
  sourceHub,
  destinationHub,
  distance,
  travelTime,
  fuelCost,
  trafficMultiplier: 1,
  blocked: false,
  isActive: true,
  ...overrides,
});

describe('Priority Queue (Functional Binary Heap)', () => {
  it('pops items in ascending order for a Min-Heap', () => {
    const pq = createPriorityQueue<number>((a, b) => a - b);
    [42, 7, 19, 3, 7, 100, 1].forEach((n) => pq.push(n));

    assert.equal(pq.size(), 7);
    assert.equal(pq.peek(), 1);

    const popped: number[] = [];
    while (!pq.isEmpty()) {
      popped.push(pq.pop() as number);
    }

    assert.deepEqual(popped, [1, 3, 7, 7, 19, 42, 100]);
    assert.equal(pq.pop(), undefined);
  });

  it('pops items in descending order for a Max-Heap', () => {
    const pq = createPriorityQueue<number>((a, b) => b - a);
    [10, 50, 20, 5, 30].forEach((n) => pq.push(n));

    const popped: number[] = [];
    while (!pq.isEmpty()) {
      popped.push(pq.pop() as number);
    }

    assert.deepEqual(popped, [50, 30, 20, 10, 5]);
  });
});

describe('Graph Builder', () => {
  it('excludes blocked and inactive routes by default and computes effective cost', () => {
    const routes = [
      makeRoute('r1', 'A', 'B', 100, 60, 50, { trafficMultiplier: 1.5 }),
      makeRoute('r2', 'B', 'C', 80, 40, 30, { blocked: true }),
      makeRoute('r3', 'A', 'C', 200, 120, 90, { isActive: false }),
    ];

    const graph = buildRouteGraph(routes);
    assert.equal(graph.edges.length, 1);
    assert.equal(graph.edges[0].routeId, 'r1');
    assert.equal(graph.edges[0].effectiveTravelTime, 90);
    assert.equal(graph.edges[0].effectiveCost, calculateEffectiveCost(100, 60, 50, 1.5));

    const graphWithBlocked = buildRouteGraph(routes, { includeBlocked: true });
    assert.equal(graphWithBlocked.edges.length, 2);
  });
});

describe('Dijkstra Shortest Delivery Path', () => {
  it('selects a cheaper multi-hop path over a costlier direct edge', () => {
    const routes = [
      makeRoute('direct', 'A', 'C', 300, 200, 100), // cost = 120 + 80 + 20 = 220
      makeRoute('ab', 'A', 'B', 100, 50, 25), // cost = 40 + 20 + 5 = 65
      makeRoute('bc', 'B', 'C', 80, 40, 20), // cost = 32 + 16 + 4 = 52 (total = 117)
    ];

    const result = findShortestPathFromRoutes(routes, 'A', 'C');
    assert.equal(result.found, true);
    assert.deepEqual(result.pathHubIds, ['A', 'B', 'C']);
    assert.deepEqual(result.routeIds, ['ab', 'bc']);
    assert.equal(result.totalCost, 117);
    assert.equal(result.totalDistance, 180);
    assert.equal(result.totalTravelTime, 90);
    assert.equal(result.totalFuelCost, 45);
  });

  it('reroutes dynamically when traffic multiplier spikes or route is blocked', () => {
    const baseRoutes = [
      makeRoute('ab', 'A', 'B', 50, 60, 20, { trafficMultiplier: 1 }),
      makeRoute('bc', 'B', 'C', 50, 60, 20, { trafficMultiplier: 1 }),
      makeRoute('ad', 'A', 'D', 90, 70, 30, { trafficMultiplier: 1 }),
      makeRoute('dc', 'D', 'C', 90, 70, 30, { trafficMultiplier: 1 }),
    ];

    const initial = findShortestPathFromRoutes(baseRoutes, 'A', 'C');
    assert.deepEqual(initial.pathHubIds, ['A', 'B', 'C']);

    // Heavy traffic on A->B forces reroute through D
    const heavyTraffic = baseRoutes.map((route) =>
      route._id === 'ab' ? { ...route, trafficMultiplier: 4 } : route,
    );
    const rerouted = findShortestPathFromRoutes(heavyTraffic, 'A', 'C');
    assert.deepEqual(rerouted.pathHubIds, ['A', 'D', 'C']);

    // Blocking A->D and A->B leaves no path
    const blockedAll = baseRoutes.map((route) =>
      route._id === 'ab' || route._id === 'ad' ? { ...route, blocked: true } : route,
    );
    const unroutable = findShortestPathFromRoutes(blockedAll, 'A', 'C');
    assert.equal(unroutable.found, false);
    assert.deepEqual(unroutable.pathHubIds, []);
  });

  it('returns zero-cost single-node path when source equals destination', () => {
    const graph = buildRouteGraph([makeRoute('r1', 'A', 'B', 10, 10, 10)]);
    const result = findShortestPath(graph, 'A', 'A');
    assert.equal(result.found, true);
    assert.deepEqual(result.pathHubIds, ['A']);
    assert.equal(result.totalCost, 0);
  });

  it('handles missing hubs cleanly', () => {
    const graph = buildRouteGraph([makeRoute('r1', 'A', 'B', 10, 10, 10)]);
    const result = findShortestPath(graph, 'A', 'Z');
    assert.equal(result.found, false);
  });

  it('throws on negative edge weights', () => {
    const graph = buildRouteGraph([
      makeRoute('bad', 'A', 'B', 10, 10, 10, { effectiveCost: -5 }),
    ]);
    assert.throws(() => findShortestPath(graph, 'A', 'B'), /non-negative/);
  });
});

describe('DFS Cycle Detection', () => {
  it('returns hasCycles=false for a directed acyclic graph', () => {
    const graph = buildRouteGraph([
      makeRoute('r1', 'A', 'B', 10, 10, 5),
      makeRoute('r2', 'B', 'C', 10, 10, 5),
      makeRoute('r3', 'A', 'C', 20, 20, 10),
    ]);

    const result = detectCycles(graph);
    assert.equal(result.hasCycles, false);
    assert.equal(result.cycleCount, 0);
    assert.deepEqual(result.affectedHubIds, []);
  });

  it('detects A -> B -> C -> A and returns affected hubs', () => {
    const graph = buildRouteGraph([
      makeRoute('r1', 'A', 'B', 10, 10, 5),
      makeRoute('r2', 'B', 'C', 10, 10, 5),
      makeRoute('r3', 'C', 'A', 10, 10, 5),
      makeRoute('r4', 'C', 'D', 10, 10, 5),
    ]);

    const result = detectCycles(graph);
    assert.equal(result.hasCycles, true);
    assert.equal(result.cycleCount, 1);
    assert.deepEqual(result.cycles[0], ['A', 'B', 'C', 'A']);
    assert.deepEqual(result.affectedHubIds, ['A', 'B', 'C']);
  });

  it('supports minCycleLength to ignore 2-hop bidirectional roads', () => {
    const graph = buildRouteGraph([
      makeRoute('r1', 'A', 'B', 10, 10, 5),
      makeRoute('r2', 'B', 'A', 10, 10, 5),
    ]);

    const allCycles = detectCycles(graph);
    assert.equal(allCycles.hasCycles, true);
    assert.equal(allCycles.cycleCount, 1);

    const longOnly = detectCycles(graph, { minCycleLength: 3 });
    assert.equal(longOnly.hasCycles, false);
  });

  it('ignores blocked edges that break a cycle', () => {
    const graph = buildRouteGraph([
      makeRoute('r1', 'A', 'B', 10, 10, 5),
      makeRoute('r2', 'B', 'C', 10, 10, 5),
      makeRoute('r3', 'C', 'A', 10, 10, 5, { blocked: true }),
    ]);

    const result = detectCycles(graph);
    assert.equal(result.hasCycles, false);
  });
});

describe('Top-K Fastest Routes & K-Shortest Paths', () => {
  it('returns the top 5 fastest active routes sorted ascending using a bounded heap', () => {
    const routes = [
      makeRoute('r1', 'A', 'B', 100, 90, 20),
      makeRoute('r2', 'B', 'C', 100, 15, 20),
      makeRoute('r3', 'C', 'D', 100, 45, 20),
      makeRoute('r4', 'D', 'E', 100, 10, 20, { blocked: true }), // excluded
      makeRoute('r5', 'E', 'F', 100, 25, 20, { trafficMultiplier: 3 }), // eff=75
      makeRoute('r6', 'F', 'G', 50, 30, 10), // eff=30, lower cost
      makeRoute('r7', 'G', 'H', 150, 30, 40), // eff=30, higher cost (tie-break)
      makeRoute('r8', 'H', 'I', 60, 20, 15),
      makeRoute('r9', 'I', 'J', 60, 40, 15),
      makeRoute('r10', 'J', 'K', 60, 50, 15, { isActive: false }), // excluded
    ];

    const top5 = findTopKFastestRoutes(routes, 5);
    assert.equal(top5.length, 5);
    assert.deepEqual(
      top5.map((r) => r.routeId),
      ['r2', 'r8', 'r6', 'r7', 'r9'],
    );
  });

  it('handles k > available routes and k <= 0 safely', () => {
    const routes = [
      makeRoute('r1', 'A', 'B', 10, 15, 5),
      makeRoute('r2', 'B', 'C', 10, 20, 5),
    ];

    assert.equal(findTopKFastestRoutes(routes, 5).length, 2);
    assert.equal(findTopKFastestRoutes(routes, 0).length, 0);
  });

  it('finds K-shortest loopless paths between two hubs via Yen algorithm', () => {
    const graph = buildRouteGraph([
      makeRoute('ab', 'A', 'B', 10, 10, 10),
      makeRoute('bc', 'B', 'C', 10, 10, 10),
      makeRoute('ad', 'A', 'D', 15, 15, 15),
      makeRoute('dc', 'D', 'C', 15, 15, 15),
      makeRoute('ac', 'A', 'C', 40, 40, 40),
    ]);

    const result = findKShortestPaths(graph, 'A', 'C', 3);
    assert.equal(result.found, true);
    assert.equal(result.paths.length, 3);
    assert.deepEqual(
      result.paths.map((p) => p.pathHubIds),
      [
        ['A', 'B', 'C'],
        ['A', 'D', 'C'],
        ['A', 'C'],
      ],
    );
    assert.ok(result.paths[0].totalCost <= result.paths[1].totalCost);
    assert.ok(result.paths[1].totalCost <= result.paths[2].totalCost);
  });
});
