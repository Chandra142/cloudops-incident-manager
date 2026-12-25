export function sendSuccess(res, { statusCode = 200, message, data = null, meta } = {}) {
  const payload = { success: true };
  if (message) {
    payload.message = message;
  }
  payload.data = data;
  if (meta) {
    payload.meta = meta;
  }
  return res.status(statusCode).json(payload);
}

export function sendError(
  res,
  { statusCode = 500, code = 'INTERNAL_ERROR', message, details } = {}
) {
  const error = { code, message };
  if (details && details.length > 0) {
    error.details = details;
  }
  return res.status(statusCode).json({ success: false, error });
}
