import { HydratedDocument, Schema, model } from 'mongoose';
import { IDelivery } from '../interfaces';
import { DeliveryPriority, DeliveryStatus } from '../types/domain';

export type DeliveryDocument = HydratedDocument<IDelivery>;

const deliverySchema = new Schema<IDelivery>(
  {
    trackingId: {
      type: String,
      required: [true, 'Tracking ID is required'],
      unique: true,
      uppercase: true,
      trim: true,
      minlength: [3, 'Tracking ID must be at least 3 characters'],
      maxlength: [40, 'Tracking ID cannot exceed 40 characters'],
    },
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
    assignedRouteIds: {
      type: [{ type: Schema.Types.ObjectId, ref: 'Route' }],
      default: [],
    },
    pathHubIds: {
      type: [{ type: Schema.Types.ObjectId, ref: 'Hub' }],
      default: [],
    },
    totalCost: {
      type: Number,
      default: 0,
      min: [0, 'Total cost cannot be negative'],
    },
    estimatedTime: {
      type: Number,
      default: 0,
      min: [0, 'Estimated time cannot be negative'],
    },
    status: {
      type: String,
      enum: Object.values(DeliveryStatus),
      default: DeliveryStatus.PENDING,
    },
    priority: {
      type: String,
      enum: Object.values(DeliveryPriority),
      default: DeliveryPriority.MEDIUM,
    },
    recalculationCount: {
      type: Number,
      default: 0,
      min: [0, 'Recalculation count cannot be negative'],
    },
    lastRecalculatedAt: {
      type: Date,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

// Multikey compound index for instant reverse lookup of affected pending deliveries during traffic updates
deliverySchema.index({ status: 1, assignedRouteIds: 1 });
deliverySchema.index({ sourceHub: 1, destinationHub: 1 });
deliverySchema.index({ priority: 1, status: 1, createdAt: -1 });

deliverySchema.pre('validate', function validateHubs(next) {
  if (this.sourceHub && this.destinationHub && this.sourceHub.equals(this.destinationHub)) {
    this.invalidate('destinationHub', 'Source hub and destination hub cannot be the same');
  }
  next();
});

export const DeliveryModel = model<IDelivery>('Delivery', deliverySchema);
