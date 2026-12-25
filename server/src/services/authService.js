import bcrypt from 'bcrypt';
import { getEnv } from '../config/env.js';
import { User } from '../models/index.js';
import { conflict, unauthorized } from '../utils/AppError.js';
import { ROLES } from '../utils/constants.js';

/**
 * Registers a new user. Always enforces role = 'engineer' regardless of input
 * to prevent privilege escalation via public registration.
 */
export async function registerUser({ name, email, password, title, department }) {
  const normalizedEmail = email.toLowerCase().trim();
  const existing = await User.findOne({ email: normalizedEmail }).lean();
  if (existing) {
    throw conflict('An account with this email already exists', 'EMAIL_ALREADY_EXISTS');
  }

  const env = getEnv();
  const passwordHash = await bcrypt.hash(password, env.BCRYPT_SALT_ROUNDS);

  const user = await User.create({
    name,
    email: normalizedEmail,
    passwordHash,
    role: ROLES.ENGINEER,
    ...(title ? { title } : {}),
    ...(department ? { department } : {}),
  });

  return user.toJSON();
}

export async function authenticateUser({ email, password }) {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!user || !user.isActive) {
    throw unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  return user.toJSON();
}
