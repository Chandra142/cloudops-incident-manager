import { z } from 'zod';
import { isValidObjectId } from '../utils/sanitize.js';
import { passwordSchema } from './authValidators.js';

export const userIdParamSchema = z.object({
  id: z.string().trim().refine(isValidObjectId, {
    message: 'Invalid user identifier',
  }),
});

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80).optional(),
    title: z.string().trim().min(2, 'Title must be at least 2 characters').max(80).optional(),
    department: z
      .string()
      .trim()
      .min(2, 'Department must be at least 2 characters')
      .max(80)
      .optional(),
    currentPassword: z.string().min(1).max(72).optional(),
    newPassword: passwordSchema.optional(),
  })
  .superRefine((data, ctx) => {
    const hasFields =
      data.name !== undefined ||
      data.title !== undefined ||
      data.department !== undefined ||
      data.newPassword !== undefined;
    if (!hasFields) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['body'],
        message: 'At least one profile field must be provided',
      });
    }
    if (data.newPassword && !data.currentPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['currentPassword'],
        message: 'Current password is required to set a new password',
      });
    }
  });
