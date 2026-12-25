import { z } from 'zod';

const passwordRule = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password cannot exceed 72 characters')
  .regex(/[A-Z]/, 'Include at least one uppercase letter')
  .regex(/[a-z]/, 'Include at least one lowercase letter')
  .regex(/[0-9]/, 'Include at least one number');

export const loginFormSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const registerFormSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
    email: z.string().trim().email('Enter a valid email address'),
    title: z.string().trim().max(80).optional(),
    department: z.string().trim().max(80).optional(),
    password: passwordRule,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

export const incidentFormSchema = z.object({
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
  severity: z.enum(['critical', 'high', 'medium', 'low']),
  category: z.enum([
    'server_downtime',
    'api_failure',
    'database_outage',
    'deployment_failure',
    'network_issue',
    'performance',
    'security',
    'storage',
  ]),
  affectedService: z
    .string()
    .trim()
    .min(2, 'Affected service must be at least 2 characters')
    .max(100, 'Affected service cannot exceed 100 characters'),
  assignedTo: z.string().optional(),
});

export const commentFormSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Please write a comment before posting')
    .max(2000, 'Comment cannot exceed 2000 characters'),
});

export const profileFormSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  title: z.string().trim().min(2, 'Job title must be at least 2 characters').max(80),
  department: z.string().trim().min(2, 'Department must be at least 2 characters').max(80),
});

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: passwordRule,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'New passwords do not match',
  });
