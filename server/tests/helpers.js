import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { resetEnvCache } from '../src/config/env.js';
import { ActivityLog, Comment, Counter, Incident, User } from '../src/models/index.js';
import { ROLES } from '../src/utils/constants.js';
import bcrypt from 'bcrypt';

let mongoServer;
let app;

export async function setupTestEnv() {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-secret-key-minimum-32-characters-long';
  process.env.JWT_EXPIRES_IN = '1h';
  process.env.BCRYPT_SALT_ROUNDS = '4';
  process.env.CLIENT_URL = 'http://localhost:5173';
  resetEnvCache();

  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
  app = createApp();
  return app;
}

export function getApp() {
  return app;
}

export async function clearDatabase() {
  await Promise.all([
    ActivityLog.deleteMany({}),
    Comment.deleteMany({}),
    Counter.deleteMany({}),
    Incident.deleteMany({}),
    User.deleteMany({}),
  ]);
}

export async function teardownTestEnv() {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
}

export async function createUserDirectly({
  name = 'Test User',
  email,
  password = 'Password123',
  role = ROLES.ENGINEER,
  title = 'Cloud Engineer',
  department = 'Infrastructure',
}) {
  const passwordHash = await bcrypt.hash(password, 4);
  const user = await User.create({
    name,
    email,
    passwordHash,
    role,
    title,
    department,
  });
  return user;
}

export async function loginAndGetToken(email, password = 'Password123') {
  const res = await request(app).post('/api/v1/auth/login').send({ email, password });
  // Extract HttpOnly JWT cookie value so tests can test Bearer auth cleanly as well as cookies
  const cookies = res.headers['set-cookie'] || [];
  const tokenCookie = cookies.find((c) => c.startsWith('cloudops_token='));
  const token = tokenCookie ? tokenCookie.split(';')[0].replace('cloudops_token=', '') : null;
  return {
    token,
    csrfToken: res.body?.data?.csrfToken,
    cookies,
    user: res.body?.data?.user,
    response: res,
  };
}
