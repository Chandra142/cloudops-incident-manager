import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  clearDatabase,
  createUserDirectly,
  loginAndGetToken,
  setupTestEnv,
  teardownTestEnv,
} from './helpers.js';
import { ROLES } from '../src/utils/constants.js';
import { User } from '../src/models/index.js';

describe('Authentication & Authorization API', () => {
  let app;

  beforeAll(async () => {
    app = await setupTestEnv();
  });

  beforeEach(async () => {
    await clearDatabase();
  });

  afterAll(async () => {
    await teardownTestEnv();
  });

  it('registers a new user as engineer and never exposes passwordHash', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Priya Menon',
      email: 'priya@cloudops.test',
      password: 'Password123',
      title: 'SRE',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('priya@cloudops.test');
    expect(res.body.data.user.role).toBe(ROLES.ENGINEER);
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.csrfToken).toBeTruthy();
    expect(res.headers['set-cookie']).toBeDefined();
  });

  it('prevents privilege escalation when role=admin is supplied during public registration', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Mallory User',
      email: 'mallory@cloudops.test',
      password: 'Password123',
      role: 'admin',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe(ROLES.ENGINEER);

    const saved = await User.findOne({ email: 'mallory@cloudops.test' }).lean();
    expect(saved.role).toBe(ROLES.ENGINEER);
  });

  it('rejects duplicate email registration with 409', async () => {
    await createUserDirectly({ email: 'dup@cloudops.test' });
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Duplicate User',
      email: 'DUP@cloudops.test',
      password: 'Password123',
    });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('rejects invalid registration payloads with validation errors', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: 'weak',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.length).toBeGreaterThanOrEqual(3);
  });

  it('logs in with valid credentials and returns current user via /auth/me', async () => {
    await createUserDirectly({ name: 'Rohan K', email: 'rohan@cloudops.test' });
    const session = await loginAndGetToken('rohan@cloudops.test', 'Password123');

    expect(session.response.status).toBe(200);
    expect(session.token).toBeTruthy();

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${session.token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('rohan@cloudops.test');
    expect(meRes.body.data.user.passwordHash).toBeUndefined();
  });

  it('rejects login with invalid credentials', async () => {
    await createUserDirectly({ email: 'valid@cloudops.test' });
    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'valid@cloudops.test',
      password: 'WrongPassword1',
    });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('blocks unauthenticated access to protected endpoints', async () => {
    const res = await request(app).get('/api/v1/incidents');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('AUTH_TOKEN_MISSING');
  });

  it('enforces CSRF header for cookie-authenticated state-changing requests', async () => {
    await createUserDirectly({ email: 'csrf@cloudops.test' });
    const session = await loginAndGetToken('csrf@cloudops.test');

    const payload = {
      title: 'Cookie auth CSRF validation test',
      description: 'Testing CSRF protection on cookie authenticated POST requests.',
      severity: 'medium',
      category: 'api_failure',
      affectedService: 'auth-service',
    };

    const withoutCsrf = await request(app)
      .post('/api/v1/incidents')
      .set('Cookie', session.cookies)
      .send(payload);
    expect(withoutCsrf.status).toBe(403);
    expect(withoutCsrf.body.error.code).toBe('CSRF_TOKEN_INVALID');

    const withCsrf = await request(app)
      .post('/api/v1/incidents')
      .set('Cookie', session.cookies)
      .set('X-CSRF-Token', session.csrfToken)
      .send(payload);
    expect(withCsrf.status).toBe(201);
  });

  it('blocks engineers from deleting or assigning incidents (RBAC)', async () => {
    const engineer = await createUserDirectly({ email: 'eng@cloudops.test', role: ROLES.ENGINEER });
    const engSession = await loginAndGetToken('eng@cloudops.test');

    const createRes = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${engSession.token}`)
      .send({
        title: 'API latency spike on gateway',
        description: 'Observed p99 latency above 2.5 seconds across eu-west-1 pods.',
        severity: 'high',
        category: 'performance',
        affectedService: 'api-gateway',
      });

    const incId = createRes.body.data.incidentId;

    const assignRes = await request(app)
      .patch(`/api/v1/incidents/${incId}/assign`)
      .set('Authorization', `Bearer ${engSession.token}`)
      .send({ assignedTo: engineer._id.toString() });
    expect(assignRes.status).toBe(403);

    const deleteRes = await request(app)
      .delete(`/api/v1/incidents/${incId}`)
      .set('Authorization', `Bearer ${engSession.token}`);
    expect(deleteRes.status).toBe(403);
  });

  it('blocks NoSQL operator injection in query parameters', async () => {
    await createUserDirectly({ email: 'sec@cloudops.test' });
    const session = await loginAndGetToken('sec@cloudops.test');

    const res = await request(app)
      .get('/api/v1/incidents?severity[$ne]=low')
      .set('Authorization', `Bearer ${session.token}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_INPUT');
  });

  it('updates own profile and prevents role tampering via /users/me', async () => {
    await createUserDirectly({ email: 'profile@cloudops.test', role: ROLES.ENGINEER });
    const session = await loginAndGetToken('profile@cloudops.test');

    const res = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${session.token}`)
      .send({ name: 'Updated Engineer', role: 'admin' });

    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('Updated Engineer');
    expect(res.body.data.role).toBe(ROLES.ENGINEER);
  });

  it('rejects password change with an incorrect currentPassword', async () => {
    const email = 'wrong-pw@cloudops.test';
    await createUserDirectly({ email });
    const session = await loginAndGetToken(email);

    const res = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${session.token}`)
      .send({
        currentPassword: 'WrongPassword1',
        newPassword: 'UpdatedPassword2',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_CURRENT_PASSWORD');

    const stillWorks = await loginAndGetToken(email, 'Password123');
    expect(stillWorks.response.status).toBe(200);
  });

  it('changes password when currentPassword is correct and omits passwordHash', async () => {
    const email = 'right-pw@cloudops.test';
    await createUserDirectly({ email });
    const session = await loginAndGetToken(email);

    const res = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${session.token}`)
      .send({
        currentPassword: 'Password123',
        newPassword: 'UpdatedPassword2',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.passwordHash).toBeUndefined();

    const oldLogin = await loginAndGetToken(email, 'Password123');
    expect(oldLogin.response.status).toBe(401);

    const newLogin = await loginAndGetToken(email, 'UpdatedPassword2');
    expect(newLogin.response.status).toBe(200);
  });
});
