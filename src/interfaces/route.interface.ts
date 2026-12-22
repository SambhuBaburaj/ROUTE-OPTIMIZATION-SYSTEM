import { Types } from 'mongoose';

export interface IRoute {
  _id: Types.ObjectId;
  sourceHub: Types.ObjectId;
  destinationHub: Types.ObjectId;
  distance: number;
  travelTime: number;
  fuelCost: number;
  trafficMultiplier: number;
  effectiveTravelTime: number;
  effectiveCost: number;
  blocked: boolean;
  isActive: boolean;
  lastTrafficUpdate?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateRouteInput {
  sourceHub: string | Types.ObjectId;
  destinationHub: string | Types.ObjectId;
  distance: number;
  travelTime: number;
  fuelCost: number;
  trafficMultiplier?: number;
  blocked?: boolean;
}

export interface UpdateTrafficInput {
  routeId: string;
  trafficMultiplier?: number;
  blocked?: boolean;
}

export interface RouteFilterOptions {
  sourceHub?: string;
  destinationHub?: string;
  blocked?: boolean;
  isActive?: boolean;
}
