import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { getEnv } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createApiLimiter } from './middleware/rateLimiter.js';
import { preventNoSqlInjection } from './middleware/sanitize.js';
import { createApiRouter } from './routes/index.js';
import { forbidden } from './utils/AppError.js';

export function createApp() {
  const env = getEnv();
  const app = express();

  // Required behind Render/reverse proxies so rate-limiting & secure cookies work correctly
  if (env.isProd) {
    app.set('trust proxy', 1);
  }

  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        // Allow server-to-server requests, curl, and health checks without an Origin header
        if (!origin) {
          return callback(null, true);
        }
        const normalizedOrigin = origin.replace(/\/$/, '');
        if (env.allowedOrigins.includes(normalizedOrigin)) {
          return callback(null, true);
        }
        return callback(forbidden('Origin is not allowed by CORS policy', 'CORS_ORIGIN_DENIED'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
    })
  );

  if (!env.isTest) {
    app.use(morgan(env.isProd ? 'combined' : 'dev'));
  }

  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use(cookieParser());
  app.use(preventNoSqlInjection);

  app.use('/api/v1', createApiLimiter(), createApiRouter());

  app.get('/', (_req, res) => {
    res.json({
      success: true,
      data: {
        name: 'CloudOps API',
        version: 'v1',
        health: '/api/v1/health',
      },
    });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
