import { getEnv } from '../config/env.js';
import { getAuthCookieOptions, signAuthToken } from '../middleware/auth.js';
import { authenticateUser, registerUser } from '../services/authService.js';
import { sendSuccess } from '../utils/response.js';

export async function register(req, res) {
  const user = await registerUser(req.validated.body);
  const { token, csrfToken } = signAuthToken(user);
  const env = getEnv();

  res.cookie(env.COOKIE_NAME, token, getAuthCookieOptions());

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Account registered successfully',
    data: { user, csrfToken },
  });
}

export async function login(req, res) {
  const user = await authenticateUser(req.validated.body);
  const { token, csrfToken } = signAuthToken(user);
  const env = getEnv();

  res.cookie(env.COOKIE_NAME, token, getAuthCookieOptions());

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Signed in successfully',
    data: { user, csrfToken },
  });
}

export async function logout(_req, res) {
  const env = getEnv();
  res.clearCookie(env.COOKIE_NAME, {
    ...getAuthCookieOptions(),
    maxAge: 0,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Signed out successfully',
    data: null,
  });
}

export async function me(req, res) {
  return sendSuccess(res, {
    statusCode: 200,
    data: {
      user: req.user,
      csrfToken: req.csrfToken,
    },
  });
}
