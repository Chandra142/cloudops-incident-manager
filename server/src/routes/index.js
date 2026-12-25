import { Router } from 'express';
import { isDatabaseReady } from '../config/db.js';
import { createAuthRouter } from './authRoutes.js';
import incidentRoutes from './incidentRoutes.js';
import userRoutes from './userRoutes.js';
import { analyticsRouter, dashboardRouter } from './analyticsRoutes.js';

export function createApiRouter() {
  const router = Router();

  router.get('/health', (_req, res) => {
    const dbReady = isDatabaseReady();
    const statusCode = dbReady ? 200 : 503;

    res.status(statusCode).json({
      success: dbReady,
      data: {
        status: dbReady ? 'ok' : 'degraded',
        service: 'cloudops-api',
        database: dbReady ? 'connected' : 'disconnected',
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      },
    });
  });

  router.use('/auth', createAuthRouter());
  router.use('/incidents', incidentRoutes);
  router.use('/users', userRoutes);
  router.use('/dashboard', dashboardRouter);
  router.use('/analytics', analyticsRouter);

  return router;
}
