import { Types } from 'mongoose';

export interface GeoPoint {
  type: 'Point';
  coordinates: [number, number]; // [longitude, latitude]
}

export interface IHub {
  _id: Types.ObjectId;
  name: string;
  code: string;
  city: string;
  address?: string;
  location?: GeoPoint;
  capacity: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateHubInput {
  name: string;
  code: string;
  city: string;
  address?: string;
  location?: GeoPoint;
  capacity?: number;
}

export interface HubFilterOptions {
  city?: string;
  isActive?: boolean;
  search?: string;
}
