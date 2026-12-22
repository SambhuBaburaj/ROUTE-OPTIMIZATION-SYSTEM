import { HydratedDocument, Schema, model } from 'mongoose';
import { GeoPoint, IHub } from '../interfaces';

export type HubDocument = HydratedDocument<IHub>;

const geoPointSchema = new Schema<GeoPoint>(
  {
    type: {
      type: String,
      enum: ['Point'],
      required: true,
      default: 'Point',
    },
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: (coords: number[]) =>
          coords.length === 2 &&
          coords[0] >= -180 &&
          coords[0] <= 180 &&
          coords[1] >= -90 &&
          coords[1] <= 90,
        message: 'Location coordinates must be valid [longitude, latitude] values',
      },
    },
  },
  { _id: false },
);

const hubSchema = new Schema<IHub>(
  {
    name: {
      type: String,
      required: [true, 'Hub name is required'],
      trim: true,
      minlength: [2, 'Hub name must be at least 2 characters'],
      maxlength: [120, 'Hub name cannot exceed 120 characters'],
    },
    code: {
      type: String,
      required: [true, 'Hub code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      minlength: [2, 'Hub code must be at least 2 characters'],
      maxlength: [12, 'Hub code cannot exceed 12 characters'],
      match: [/^[A-Z0-9-]+$/, 'Hub code may only contain uppercase letters, numbers, and hyphens'],
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
      maxlength: [100, 'City cannot exceed 100 characters'],
    },
    address: {
      type: String,
      trim: true,
      maxlength: [250, 'Address cannot exceed 250 characters'],
    },
    location: {
      type: geoPointSchema,
      required: false,
    },
    capacity: {
      type: Number,
      default: 1000,
      min: [1, 'Capacity must be at least 1'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

hubSchema.index({ city: 1, isActive: 1 });
hubSchema.index({ location: '2dsphere' }, { sparse: true });

export const HubModel = model<IHub>('Hub', hubSchema);
