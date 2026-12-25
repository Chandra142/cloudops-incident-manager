import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { getEnv } from '../config/env.js';
import { User } from '../models/index.js';
import { forbidden, unauthorized } from '../utils/AppError.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function signAuthToken(user) {
  const env = getEnv();
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const token = jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      csrf: csrfToken,
    },
    env.JWT_SECRET,
    {
      expiresIn: env.JWT_EXPIRES_IN,
      algorithm: 'HS256',
    }
  );
  return { token, csrfToken };
}

export function getAuthCookieOptions() {
  const env = getEnv();
  return {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? env.COOKIE_SAME_SITE : 'lax',
    path: '/',
    maxAge: 24 * 60 * 60 * 1000,
  };
}

function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) {
      return { token: bearer, source: 'bearer' };
    }
  }

  const env = getEnv();
  const cookieToken = req.cookies?.[env.COOKIE_NAME];
  if (cookieToken) {
    return { token: cookieToken, source: 'cookie' };
  }

  return { token: null, source: null };
}

/**
 * Verifies the JWT from either the Authorization Bearer header or the HttpOnly cookie.
 * When authenticated via cookie on state-changing requests, enforces the JWT-bound
 * X-CSRF-Token header to protect against cross-site request forgery.
 */
export async function authenticate(req, _res, next) {
  try {
    const { token, source } = extractToken(req);
    if (!token) {
      return next(unauthorized('Authentication token is missing', 'AUTH_TOKEN_MISSING'));
    }

    const env = getEnv();
    let payload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return next(
          unauthorized('Your session has expired. Please sign in again.', 'TOKEN_EXPIRED')
        );
      }
      return next(unauthorized('Invalid authentication token', 'TOKEN_INVALID'));
    }

    if (source === 'cookie' && STATE_CHANGING_METHODS.has(req.method)) {
      const headerToken = req.headers['x-csrf-token'];
      const csrfHexPattern = /^[a-f0-9]{48}$/;
      if (
        typeof headerToken !== 'string' ||
        typeof payload.csrf !== 'string' ||
        !csrfHexPattern.test(headerToken) ||
        !csrfHexPattern.test(payload.csrf) ||
        !crypto.timingSafeEqual(Buffer.from(headerToken, 'hex'), Buffer.from(payload.csrf, 'hex'))
      ) {
        return next(forbidden('Invalid or missing CSRF token', 'CSRF_TOKEN_INVALID'));
      }
    }

    const user = await User.findById(payload.sub).select('-passwordHash');
    if (!user || !user.isActive) {
      return next(unauthorized('User account not found or deactivated', 'USER_INACTIVE'));
    }

    req.user = user;
    req.authSource = source;
    req.csrfToken = payload.csrf || null;
    return next();
  } catch (err) {
    return next(err);
  }
}

export function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(unauthorized());
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        forbidden('You do not have permission to perform this action', 'INSUFFICIENT_PERMISSIONS')
      );
    }
    return next();
  };
}
