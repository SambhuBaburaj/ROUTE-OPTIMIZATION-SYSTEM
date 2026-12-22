import {
  CycleDetectionOptions,
  CycleDetectionResult,
  RouteGraph,
} from '../interfaces';

const enum NodeColor {
  WHITE = 0, // Unvisited
  GRAY = 1, // Currently in DFS recursion path
  BLACK = 2, // Fully explored
}

interface DfsFrame {
  node: string;
  neighborIndex: number;
}

/**
 * Produces a rotation-invariant key for deduplicating identical cycles
 * (e.g. A->B->C->A and B->C->A->B produce the same canonical key).
 */
const canonicalCycleKey = (cycle: string[]): string => {
  const ring = cycle.slice(0, -1); // exclude closing duplicate node
  if (ring.length === 0) {
    return '';
  }

  let best = ring.join('->');
  for (let i = 1; i < ring.length; i += 1) {
    const rotated = [...ring.slice(i), ...ring.slice(0, i)].join('->');
    if (rotated < best) {
      best = rotated;
    }
  }
  return best;
};

/**
 * Detects directed circular dependencies (e.g. A -> B -> C -> A) using
 * iterative 3-color DFS to avoid call-stack overflow on large graphs.
 * Complexity: O(V + E)
 */
export const detectCycles = (
  graph: RouteGraph,
  options: CycleDetectionOptions = {},
): CycleDetectionResult => {
  const minCycleLength = Math.max(2, options.minCycleLength ?? 2);
  const colors = new Map<string, NodeColor>();
  const pathStack: string[] = [];
  const pathIndexMap = new Map<string, number>();

  const cycles: string[][] = [];
  const seenCycleKeys = new Set<string>();
  const affectedHubSet = new Set<string>();

  const sortedNodes = [...graph.nodes].sort();

  for (const startNode of sortedNodes) {
    if ((colors.get(startNode) ?? NodeColor.WHITE) !== NodeColor.WHITE) {
      continue;
    }

    const callStack: DfsFrame[] = [{ node: startNode, neighborIndex: 0 }];
    colors.set(startNode, NodeColor.GRAY);
    pathIndexMap.set(startNode, pathStack.length);
    pathStack.push(startNode);

    while (callStack.length > 0) {
      const frame = callStack[callStack.length - 1];
      const neighbors = graph.adjacency.get(frame.node) ?? [];

      if (frame.neighborIndex >= neighbors.length) {
        colors.set(frame.node, NodeColor.BLACK);
        pathStack.pop();
        pathIndexMap.delete(frame.node);
        callStack.pop();
        continue;
      }

      const edge = neighbors[frame.neighborIndex];
      frame.neighborIndex += 1;

      if (edge.blocked) {
        continue;
      }

      const nextNode = edge.destinationHub;
      const nextColor = colors.get(nextNode) ?? NodeColor.WHITE;

      if (nextColor === NodeColor.WHITE) {
        colors.set(nextNode, NodeColor.GRAY);
        pathIndexMap.set(nextNode, pathStack.length);
        pathStack.push(nextNode);
        callStack.push({ node: nextNode, neighborIndex: 0 });
      } else if (nextColor === NodeColor.GRAY) {
        const cycleStartIndex = pathIndexMap.get(nextNode);
        if (cycleStartIndex !== undefined) {
          const cycleNodes = pathStack.slice(cycleStartIndex);
          if (cycleNodes.length >= minCycleLength) {
            const closedCycle = [...cycleNodes, nextNode];
            const key = canonicalCycleKey(closedCycle);
            if (!seenCycleKeys.has(key)) {
              seenCycleKeys.add(key);
              cycles.push(closedCycle);
              for (const hubId of cycleNodes) {
                affectedHubSet.add(hubId);
              }
            }
          }
        }
      }
    }
  }

  return {
    hasCycles: cycles.length > 0,
    cycleCount: cycles.length,
    cycles,
    affectedHubIds: [...affectedHubSet].sort(),
  };
};
