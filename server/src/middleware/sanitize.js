import { badRequest } from '../utils/AppError.js';
import { hasMongoOperator, sanitizeMongoObject } from '../utils/sanitize.js';

/**
 * Protects against NoSQL operator injection (e.g. {"$gt": ""} or dotted keys).
 * Sanitizes req.body and rejects suspicious query/param operator keys without
 * mutating Express 5's read-only req.query property.
 */
export function preventNoSqlInjection(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeMongoObject(req.body);
  }

  if (hasMongoOperator(req.query) || hasMongoOperator(req.params)) {
    return next(badRequest('Invalid characters in request parameters', 'INVALID_INPUT'));
  }

  return next();
}
