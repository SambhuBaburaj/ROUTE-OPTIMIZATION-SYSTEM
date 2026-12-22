import { HydratedDocument, Schema, model } from 'mongoose';
import { IRoute } from '../interfaces';
import {
  calculateEffectiveCost,
  calculateEffectiveTravelTime,
} from '../utils/costCalculator';

export type RouteDocument = HydratedDocument<IRoute>;

const routeSchema = new Schema<IRoute>(
  {
    sourceHub: {
      type: Schema.Types.ObjectId,
      ref: 'Hub',
      required: [true, 'Source hub is required'],
    },
    destinationHub: {
      type: Schema.Types.ObjectId,
      ref: 'Hub',
      required: [true, 'Destination hub is required'],
    },
    distance: {
      type: Number,
      required: [true, 'Distance is required'],
      min: [0, 'Distance cannot be negative'],
    },
    travelTime: {
      type: Number,
      required: [true, 'Travel time is required'],
      min: [0, 'Travel time cannot be negative'],
    },
    fuelCost: {
      type: Number,
      required: [true, 'Fuel cost is required'],
      min: [0, 'Fuel cost cannot be negative'],
    },
    trafficMultiplier: {
      type: Number,
      default: 1,
      min: [0.1, 'Traffic multiplier must be at least 0.1'],
      max: [10, 'Traffic multiplier cannot exceed 10'],
    },
    effectiveTravelTime: {
      type: Number,
      required: true,
      min: [0, 'Effective travel time cannot be negative'],
    },
    effectiveCost: {
      type: Number,
      required: true,
      min: [0, 'Effective cost cannot be negative'],
    },
    blocked: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastTrafficUpdate: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

// Prevent duplicate directed edges between the same pair of hubs
routeSchema.index({ sourceHub: 1, destinationHub: 1 }, { unique: true });

// Fast adjacency-list & active route filtering
routeSchema.index({ sourceHub: 1, blocked: 1, isActive: 1 });

// Fast Top-K fastest route queries
routeSchema.index({ blocked: 1, isActive: 1, effectiveTravelTime: 1 });

// Fast cost-sorted analytics & filtering
routeSchema.index({ blocked: 1, isActive: 1, effectiveCost: 1 });

// Prevent self-loop routes and keep derived metrics consistent
routeSchema.pre('validate', function computeDerivedMetrics(next) {
  if (this.sourceHub && this.destinationHub && this.sourceHub.equals(this.destinationHub)) {
    this.invalidate('destinationHub', 'Source hub and destination hub cannot be the same');
  }

  if (
    typeof this.distance === 'number' &&
    typeof this.travelTime === 'number' &&
    typeof this.fuelCost === 'number'
  ) {
    const multiplier = typeof this.trafficMultiplier === 'number' ? this.trafficMultiplier : 1;
    this.effectiveTravelTime = calculateEffectiveTravelTime(this.travelTime, multiplier);
    this.effectiveCost = calculateEffectiveCost(
      this.distance,
      this.travelTime,
      this.fuelCost,
      multiplier,
    );
  }

  next();
});

export const RouteModel = model<IRoute>('Route', routeSchema);
