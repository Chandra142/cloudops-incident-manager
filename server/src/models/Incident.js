import mongoose from 'mongoose';
import { CATEGORY_VALUES, SEVERITY_VALUES, STATUSES, STATUS_VALUES } from '../utils/constants.js';

const incidentSchema = new mongoose.Schema(
  {
    incidentId: {
      type: String,
      required: [true, 'Incident identifier is required'],
      unique: true,
      uppercase: true,
      trim: true,
      match: [/^INC-\d+$/, 'Incident identifier must match INC-<digits>'],
      immutable: true,
    },
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      minlength: [5, 'Title must be at least 5 characters'],
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      required: [true, 'Incident description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [5000, 'Description cannot exceed 5000 characters'],
    },
    severity: {
      type: String,
      enum: {
        values: SEVERITY_VALUES,
        message: 'Invalid severity: {VALUE}',
      },
      required: [true, 'Severity is required'],
    },
    status: {
      type: String,
      enum: {
        values: STATUS_VALUES,
        message: 'Invalid status: {VALUE}',
      },
      default: STATUSES.OPEN,
      required: true,
    },
    category: {
      type: String,
      enum: {
        values: CATEGORY_VALUES,
        message: 'Invalid category: {VALUE}',
      },
      required: [true, 'Category is required'],
    },
    affectedService: {
      type: String,
      required: [true, 'Affected service is required'],
      trim: true,
      minlength: [2, 'Affected service must be at least 2 characters'],
      maxlength: [100, 'Affected service cannot exceed 100 characters'],
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reporter reference is required'],
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolutionNotes: {
      type: String,
      trim: true,
      default: '',
      maxlength: [3000, 'Resolution notes cannot exceed 3000 characters'],
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    closedAt: {
      type: Date,
      default: null,
    },
    reopenCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastReopenedAt: {
      type: Date,
      default: null,
    },
    isSampleData: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Compound & single-field indexes supporting filtered pagination, sorting, and analytics
incidentSchema.index({ createdAt: -1, _id: -1 });
incidentSchema.index({ status: 1, createdAt: -1, _id: -1 });
incidentSchema.index({ assignedTo: 1, createdAt: -1, _id: -1 });
incidentSchema.index({ status: 1, severity: 1, createdAt: -1 });
incidentSchema.index({ assignedTo: 1, status: 1 });
incidentSchema.index({ category: 1, createdAt: -1 });
incidentSchema.index({ affectedService: 1 });
incidentSchema.index({ resolvedAt: 1 });
incidentSchema.index({ title: 'text', incidentId: 'text', affectedService: 'text' });

export const Incident = mongoose.model('Incident', incidentSchema);
