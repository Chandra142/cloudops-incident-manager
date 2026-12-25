import { getEnv } from '../config/env.js';
import { sendError } from '../utils/response.js';

export function notFoundHandler(req, res) {
  return sendError(res, {
    statusCode: 404,
    code: 'ROUTE_NOT_FOUND',
    message: `Route ${req.method} ${req.originalUrl} not found`,
  });
}

export function errorHandler(err, req, res, _next) {
  const env = getEnv();

  // Operational AppError
  if (err.isOperational) {
    return sendError(res, {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      details: err.details,
    });
  }

  // Invalid JSON body from express.json()
  if (err.type === 'entity.parse.failed') {
    return sendError(res, {
      statusCode: 400,
      code: 'INVALID_JSON',
      message: 'Malformed JSON request body',
    });
  }

  // Payload too large
  if (err.type === 'entity.too.large') {
    return sendError(res, {
      statusCode: 413,
      code: 'PAYLOAD_TOO_LARGE',
      message: 'Request payload exceeds allowed size limit',
    });
  }

  // Mongoose invalid ObjectId CastError
  if (err.name === 'CastError') {
    return sendError(res, {
      statusCode: 400,
      code: 'INVALID_IDENTIFIER',
      message: `Invalid identifier for field "${err.path}"`,
    });
  }

  // Mongoose schema validation error
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return sendError(res, {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Database validation failed',
      details,
    });
  }

  // MongoDB duplicate key error
  if (err.code === 11000) {
    const duplicateField = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'field';
    return sendError(res, {
      statusCode: 409,
      code: 'DUPLICATE_KEY',
      message: `A record with that ${duplicateField} already exists`,
    });
  }

  // Unexpected errors (never leak stack traces or internal details in production)
  if (!env.isTest) {
    console.error(`[Error] ${req.method} ${req.originalUrl}:`, err);
  }

  return sendError(res, {
    statusCode: 500,
    code: 'INTERNAL_ERROR',
    message: env.isProd
      ? 'An unexpected server error occurred'
      : err.message || 'Internal server error',
  });
}
