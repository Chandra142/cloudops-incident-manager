import { Router } from 'express';
import {
  dashboardActivity,
  dashboardSummary,
  resolution,
  severity,
  status,
  trends,
  workload,
} from '../controllers/analyticsController.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  analyticsQuerySchema,
  dashboardActivityQuerySchema,
} from '../validators/analyticsValidators.js';

export const dashboardRouter = Router();
dashboardRouter.use(authenticate);
dashboardRouter.get('/summary', dashboardSummary);
dashboardRouter.get(
  '/activity',
  validate({ query: dashboardActivityQuerySchema }),
  dashboardActivity
);

export const analyticsRouter = Router();
analyticsRouter.use(authenticate);
analyticsRouter.get('/severity', validate({ query: analyticsQuerySchema }), severity);
analyticsRouter.get('/status', validate({ query: analyticsQuerySchema }), status);
analyticsRouter.get('/trends', validate({ query: analyticsQuerySchema }), trends);
analyticsRouter.get('/resolution', validate({ query: analyticsQuerySchema }), resolution);
analyticsRouter.get('/workload', validate({ query: analyticsQuerySchema }), workload);
