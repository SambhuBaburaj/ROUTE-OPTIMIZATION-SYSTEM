import { Types } from 'mongoose';

export interface PriorityQueue<T> {
  push: (item: T) => void;
  pop: () => T | undefined;
  peek: () => T | undefined;
  size: () => number;
  isEmpty: () => boolean;
  toArray: () => T[];
}

export interface GraphRouteInput {
  _id: string | Types.ObjectId;
  sourceHub: string | Types.ObjectId;
  destinationHub: string | Types.ObjectId;
  distance: number;
  travelTime: number;
  fuelCost: number;
  trafficMultiplier?: number;
  effectiveTravelTime?: number;
  effectiveCost?: number;
  blocked?: boolean;
  isActive?: boolean;
}

export interface GraphEdge {
  routeId: string;
  sourceHub: string;
  destinationHub: string;
  distance: number;
  travelTime: number;
  fuelCost: number;
  trafficMultiplier: number;
  effectiveTravelTime: number;
  effectiveCost: number;
  blocked: boolean;
}

export interface RouteGraph {
  adjacency: Map<string, GraphEdge[]>;
  nodes: Set<string>;
  edges: GraphEdge[];
}

export interface BuildGraphOptions {
  includeBlocked?: boolean;
}

export interface ShortestPathOptions {
  excludedRouteIds?: Set<string>;
  excludedHubIds?: Set<string>;
}

export interface ShortestPathResult {
  found: boolean;
  pathHubIds: string[];
  routeIds: string[];
  totalCost: number;
  totalDistance: number;
  totalTravelTime: number;
  totalFuelCost: number;
  edges: GraphEdge[];
}

export interface CycleDetectionOptions {
  minCycleLength?: number;
}

export interface CycleDetectionResult {
  hasCycles: boolean;
  cycleCount: number;
  cycles: string[][];
  affectedHubIds: string[];
}

export interface TopRouteItem {
  routeId: string;
  sourceHub: string;
  destinationHub: string;
  distance: number;
  travelTime: number;
  fuelCost: number;
  trafficMultiplier: number;
  effectiveTravelTime: number;
  effectiveCost: number;
}

export interface KShortestPathsResult {
  found: boolean;
  paths: ShortestPathResult[];
}
