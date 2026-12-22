import { UserRole } from '../types/auth';
import { DeliveryPriority, DeliveryStatus } from '../types/domain';
import {
  CycleDetectionResult,
  ShortestPathResult,
  TopRouteItem,
} from './algorithm.interface';
import { IUser } from './user.interface';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role?: UserRole;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user: Omit<IUser, 'password'>;
}

export interface CreateDeliveryRequest {
  trackingId: string;
  sourceHub: string;
  destinationHub: string;
  priority?: DeliveryPriority;
  notes?: string;
}

export interface OptimizeResult extends ShortestPathResult {
  sourceHub: string;
  destinationHub: string;
  cached: boolean;
}

export interface RecalculationSummary {
  checkedCount: number;
  reroutedCount: number;
  unroutableCount: number;
  unchangedCount: number;
  durationMs: number;
}

export interface TrafficUpdateResult {
  updatedRouteIds: string[];
  blockedRouteIds: string[];
  notFoundRouteIds: string[];
  recalculationJobId: string | null;
  status: 'queued' | 'skipped';
}

export interface TopRoutesAnalyticsResult {
  limit: number;
  routes: TopRouteItem[];
  cached: boolean;
}

export interface CycleAnalyticsResult extends CycleDetectionResult {
  minCycleLength: number;
  cached: boolean;
}

export interface UpdateDeliveryStatusInput {
  deliveryId: string;
  status: DeliveryStatus;
}
