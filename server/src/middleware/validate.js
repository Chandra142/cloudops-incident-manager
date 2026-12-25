import { badRequest } from '../utils/AppError.js';

function formatZodIssues(error, source) {
  return error.issues.map((issue) => ({
    field: issue.path.join('.') || source,
    message: issue.message,
  }));
}

/**
 * Validates request body, query, and/or params against Zod schemas.
 * Stores sanitized output on req.validated (compatible with Express 5 read-only req.query).
 */
export function validate({ body, query, params } = {}) {
  return (req, _res, next) => {
    req.validated = req.validated || {};

    if (params) {
      const result = params.safeParse(req.params);
      if (!result.success) {
        return next(
          badRequest(
            'Invalid route parameters',
            'VALIDATION_ERROR',
            formatZodIssues(result.error, 'params')
          )
        );
      }
      req.validated.params = result.data;
    }

    if (query) {
      const result = query.safeParse(req.query);
      if (!result.success) {
        return next(
          badRequest(
            'Invalid query parameters',
            'VALIDATION_ERROR',
            formatZodIssues(result.error, 'query')
          )
        );
      }
      req.validated.query = result.data;
    }

    if (body) {
      const result = body.safeParse(req.body);
      if (!result.success) {
        return next(
          badRequest('Validation failed', 'VALIDATION_ERROR', formatZodIssues(result.error, 'body'))
        );
      }
      req.validated.body = result.data;
      req.body = result.data;
    }

    return next();
  };
}
