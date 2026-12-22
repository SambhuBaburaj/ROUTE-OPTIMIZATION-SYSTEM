import { Types } from 'mongoose';
import { DeliveryPriority, DeliveryStatus } from '../types/domain';

export interface IDelivery {
  _id: Types.ObjectId;
  trackingId: string;
  sourceHub: Types.ObjectId;
  destinationHub: Types.ObjectId;
  assignedRouteIds: Types.ObjectId[];
  pathHubIds: Types.ObjectId[];
  totalCost: number;
  estimatedTime: number;
  status: DeliveryStatus;
  priority: DeliveryPriority;
  recalculationCount: number;
  lastRecalculatedAt?: Date;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateDeliveryInput {
  trackingId: string;
  sourceHub: string | Types.ObjectId;
  destinationHub: string | Types.ObjectId;
  assignedRouteIds?: Array<string | Types.ObjectId>;
  pathHubIds?: Array<string | Types.ObjectId>;
  totalCost?: number;
  estimatedTime?: number;
  status?: DeliveryStatus;
  priority?: DeliveryPriority;
  notes?: string;
}

export interface UpdateDeliveryRouteInput {
  deliveryId: string;
  assignedRouteIds: Array<string | Types.ObjectId>;
  pathHubIds: Array<string | Types.ObjectId>;
  totalCost: number;
  estimatedTime: number;
  status: DeliveryStatus;
}

export interface DeliveryFilterOptions {
  status?: DeliveryStatus;
  priority?: DeliveryPriority;
  sourceHub?: string;
  destinationHub?: string;
}
