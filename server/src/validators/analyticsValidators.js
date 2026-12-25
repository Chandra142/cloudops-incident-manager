import { z } from 'zod';

const dateQuery = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Invalid date format',
  })
  .optional();

export const analyticsQuerySchema = z.object({
  startDate: dateQuery,
  endDate: dateQuery,
  days: z.coerce.number().int().min(1).max(365).optional(),
});

export const dashboardActivityQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(12),
});
