import { Router } from 'express';
import { login, logout, me, register } from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { createAuthLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../validators/authValidators.js';

export function createAuthRouter() {
  const router = Router();
  const authLimiter = createAuthLimiter();

  router.post('/register', authLimiter, validate({ body: registerSchema }), register);
  router.post('/login', authLimiter, validate({ body: loginSchema }), login);
  router.post('/logout', logout);
  router.get('/me', authenticate, me);

  return router;
}
