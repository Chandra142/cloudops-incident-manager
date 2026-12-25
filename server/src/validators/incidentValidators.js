import { z } from 'zod';
import {
  CATEGORY_VALUES,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  SEVERITY_VALUES,
  STATUS_VALUES,
  STATUSES,
} from '../utils/constants.js';
import { isValidIncidentIdentifier, isValidObjectId } from '../utils/sanitize.js';

const objectIdString = z.string().refine(isValidObjectId, {
  message: 'Must be a valid user identifier',
});

export const incidentIdParamSchema = z.object({
  id: z.string().trim().refine(isValidIncidentIdentifier, {
    message: 'Invalid incident identifier. Use an ObjectId or code like INC-0001.',
  }),
});

export const createIncidentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, 'Title must be at least 5 characters')
    .max(160, 'Title cannot exceed 160 characters'),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters')
    .max(5000, 'Description cannot exceed 5000 characters'),
  severity: z.enum(SEVERITY_VALUES, {
    errorMap: () => ({ message: 'Severity must be critical, high, medium, or low' }),
  }),
  category: z.enum(CATEGORY_VALUES, {
    errorMap: () => ({ message: 'Please select a valid incident category' }),
  }),
  affectedService: z
    .string()
    .trim()
    .min(2, 'Affected service must be at least 2 characters')
    .max(100, 'Affected service cannot exceed 100 characters'),
  assignedTo: objectIdString.nullable().optional(),
});

export const updateIncidentSchema = z
  .object({
    title: z.string().trim().min(5).max(160).optional(),
    description: z.string().trim().min(10).max(5000).optional(),
    severity: z.enum(SEVERITY_VALUES).optional(),
    category: z.enum(CATEGORY_VALUES).optional(),
    affectedService: z.string().trim().min(2).max(100).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const updateIncidentStatusSchema = z
  .object({
    status: z.enum(STATUS_VALUES, {
      errorMap: () => ({ message: 'Invalid incident status' }),
    }),
    resolutionNotes: z.string().trim().max(3000).optional(),
    reason: z.string().trim().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.status === STATUSES.RESOLVED) {
      if (!data.resolutionNotes || data.resolutionNotes.trim().length < 10) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['resolutionNotes'],
          message:
            'Resolution notes of at least 10 characters are required when resolving an incident',
        });
      }
    }
  });

export const assignIncidentSchema = z.object({
  assignedTo: objectIdString.nullable(),
});

export const createCommentSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Comment cannot be empty')
    .max(2000, 'Comment cannot exceed 2000 characters'),
});

const dateQuerySchema = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Must be a valid ISO date string',
  })
  .optional();

export const listIncidentsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
    search: z.string().trim().max(120).optional(),
    severity: z.enum(SEVERITY_VALUES).optional(),
    status: z.enum(STATUS_VALUES).optional(),
    category: z.enum(CATEGORY_VALUES).optional(),
    assignedTo: z
      .string()
      .trim()
      .refine((val) => val === 'unassigned' || isValidObjectId(val), {
        message: 'assignedTo must be "unassigned" or a valid user ID',
      })
      .optional(),
    affectedService: z.string().trim().max(100).optional(),
    startDate: dateQuerySchema,
    endDate: dateQuerySchema,
    sortBy: z
      .enum(['createdAt', 'updatedAt', 'severity', 'status', 'incidentId', 'title'])
      .default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  })
  .superRefine((data, ctx) => {
    if (!data.startDate || !data.endDate) return;
    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    if (/^\d{4}-\d{2}-\d{2}$/.test(data.endDate)) {
      end.setUTCHours(23, 59, 59, 999);
    }
    if (start > end) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endDate'],
        message: 'End date must be on or after start date',
      });
    }
  });
