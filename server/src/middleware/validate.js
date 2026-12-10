import { ZodError } from 'zod';
import { ApiError } from '../utils/http.js';

/** validate({ body, query, params }) – parses & replaces request parts with Zod output. */
export const validate = (schemas) => (req, _res, next) => {
  try {
    if (schemas.body) req.body = schemas.body.parse(req.body);
    if (schemas.query) req.validQuery = schemas.query.parse(req.query);
    if (schemas.params) req.params = schemas.params.parse(req.params);
    next();
  } catch (err) {
    if (err instanceof ZodError) {
      next(ApiError.badRequest('Validation failed', err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))));
    } else next(err);
  }
};

export function notFound(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  let status = err.status || 500;
  let message = err.message || 'Internal server error';
  if (err.name === 'CastError') { status = 400; message = 'Invalid id'; }
  if (err.code === 11000) { status = 409; message = 'Duplicate value'; }
  if (status >= 500) console.error('[error]', err);
  res.status(status).json({ error: message, details: err.details });
}
