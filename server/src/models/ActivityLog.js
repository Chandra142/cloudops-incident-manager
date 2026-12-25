import mongoose from 'mongoose';
import { ACTIVITY_ACTION_VALUES } from '../utils/constants.js';

const activityLogSchema = new mongoose.Schema(
  {
    incident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      required: true,
      immutable: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },
    action: {
      type: String,
      enum: {
        values: ACTIVITY_ACTION_VALUES,
        message: 'Invalid activity action: {VALUE}',
      },
      required: true,
      immutable: true,
    },
    previousValue: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
      immutable: true,
    },
    updatedValue: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
      immutable: true,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
      immutable: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  {
    versionKey: false,
  }
);

activityLogSchema.index({ incident: 1, createdAt: -1 });
activityLogSchema.index({ createdAt: -1 });

export const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);
