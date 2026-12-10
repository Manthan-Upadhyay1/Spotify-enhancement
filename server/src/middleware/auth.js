import { ApiError } from '../utils/http.js';
import { verifyAccessToken } from '../utils/tokens.js';

/** Requires a valid "Authorization: Bearer <accessToken>" header. */
export function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(ApiError.unauthorized('Missing access token'));
  try {
    const payload = verifyAccessToken(token);
    req.user = { id: payload.sub, username: payload.username };
    return next();
  } catch {
    return next(ApiError.unauthorized('Invalid or expired access token'));
  }
}
