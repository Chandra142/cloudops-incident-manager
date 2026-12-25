import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import {
  clearDatabase,
  createUserDirectly,
  loginAndGetToken,
  setupTestEnv,
  teardownTestEnv,
} from './helpers.js';
import { Incident } from '../src/models/index.js';
import { ROLES } from '../src/utils/constants.js';

describe('Search, Filtering, Analytics & Health API', () => {
  let app;
  let adminToken;
  let engUser;

  beforeAll(async () => {
    app = await setupTestEnv();
  });

  beforeEach(async () => {
    await clearDatabase();
    await createUserDirectly({
      name: 'Admin Lead',
      email: 'admin@cloudops.test',
      role: ROLES.ADMIN,
    });
    engUser = await createUserDirectly({
      name: 'Priya SRE',
      email: 'priya@cloudops.test',
      role: ROLES.ENGINEER,
    });
    adminToken = (await loginAndGetToken('admin@cloudops.test')).token;
  });

  afterAll(async () => {
    await teardownTestEnv();
  });

  it('returns empty dashboard metrics cleanly with null MTTR when no incidents exist', async () => {
    const res = await request(app)
      .get('/api/v1/dashboard/summary')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.totalIncidents).toBe(0);
    expect(res.body.data.activeIncidents).toBe(0);
    expect(res.body.data.criticalIncidents).toBe(0);
    expect(res.body.data.resolvedIncidents).toBe(0);
    expect(res.body.data.unassignedIncidents).toBe(0);
    expect(res.body.data.mttrHours).toBeNull();
    expect(res.body.data.resolutionRate).toBe(0);
  });

  it('supports search, severity/status/assignee filtering, sorting, and server-side pagination', async () => {
    const firstCreate = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Payment API returning 500 errors',
        description: 'Gateway upstream returning internal server error responses.',
        severity: 'critical',
        category: 'api_failure',
        affectedService: 'payment-api',
        assignedTo: engUser._id.toString(),
      });
    expect(firstCreate.status).toBe(201);

    await request(app).post('/api/v1/incidents').set('Authorization', `Bearer ${adminToken}`).send({
      title: 'Disk quota alert on archive bucket',
      description: 'Cold storage bucket exceeded 85 percent warning threshold.',
      severity: 'low',
      category: 'storage',
      affectedService: 'archive-s3',
    });

    await request(app).post('/api/v1/incidents').set('Authorization', `Bearer ${adminToken}`).send({
      title: 'Redis cluster memory pressure',
      description: 'Cache eviction rates rose significantly during flash sale.',
      severity: 'high',
      category: 'performance',
      affectedService: 'session-redis',
    });

    const searchRes = await request(app)
      .get('/api/v1/incidents?search=Payment')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);
    expect(searchRes.body.data[0].affectedService).toBe('payment-api');

    const unassignedRes = await request(app)
      .get('/api/v1/incidents?assignedTo=unassigned')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(unassignedRes.body.meta.total).toBe(2);

    const paginated = await request(app)
      .get('/api/v1/incidents?page=1&limit=2&sortBy=severity&sortOrder=desc')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(paginated.body.data).toHaveLength(2);
    expect(paginated.body.data[0].severity).toBe('critical');
    expect(paginated.body.data[1].severity).toBe('high');
    expect(paginated.body.meta.totalPages).toBe(2);
    expect(paginated.body.meta.hasNextPage).toBe(true);
  });

  it('calculates real MTTR, distributions, service breakdown, and workload analytics', async () => {
    const now = new Date();
    const fourHoursAgo = new Date(now.getTime() - 4 * 60 * 60 * 1000);
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);

    await Incident.create([
      {
        incidentId: 'INC-1001',
        title: 'Resolved DB failover event',
        description: 'Replica set re-elected secondary node successfully.',
        severity: 'critical',
        status: 'resolved',
        category: 'database_outage',
        affectedService: 'orders-db',
        reportedBy: engUser._id,
        assignedTo: engUser._id,
        resolutionNotes: 'Replaced failing disk volume and verified replication.',
        createdAt: fourHoursAgo,
        resolvedAt: twoHoursAgo, // 2h duration
      },
      {
        incidentId: 'INC-1002',
        title: 'Active API gateway degradation',
        description: 'Upstream request timeouts increasing steadily.',
        severity: 'high',
        status: 'investigating',
        category: 'api_failure',
        affectedService: 'api-gateway',
        reportedBy: engUser._id,
        assignedTo: null,
        createdAt: twoHoursAgo,
      },
    ]);

    const summary = await request(app)
      .get('/api/v1/dashboard/summary')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(summary.body.data.totalIncidents).toBe(2);
    expect(summary.body.data.activeIncidents).toBe(1);
    expect(summary.body.data.resolvedIncidents).toBe(1);
    expect(summary.body.data.unassignedIncidents).toBe(1);
    expect(summary.body.data.mttrHours).toBeCloseTo(2, 1);

    const sev = await request(app)
      .get('/api/v1/analytics/severity')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(sev.body.data.total).toBe(2);

    const status = await request(app)
      .get('/api/v1/analytics/status')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(status.body.data.total).toBe(2);

    const resolution = await request(app)
      .get('/api/v1/analytics/resolution')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(resolution.body.data.averageResolutionHours).toBeCloseTo(2, 1);
    expect(resolution.body.data.byService).toHaveLength(2);

    const workload = await request(app)
      .get('/api/v1/analytics/workload')
      .set('Authorization', `Bearer ${adminToken}`);
    const priya = workload.body.data.find((u) => u.email === undefined && u.name === 'Priya SRE');
    expect(priya.total).toBe(1);
    expect(priya.resolved).toBe(1);
  });

  it('lists team directory without exposing password hashes', async () => {
    const res = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(2);
    for (const user of res.body.data) {
      expect(user.passwordHash).toBeUndefined();
      expect(user.stats).toBeDefined();
    }
  });

  it('reports healthy status when connected to database', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.database).toBe('connected');
  });

  it('handles database query failures gracefully with 500 JSON error', async () => {
    const originalFind = Incident.countDocuments;
    Incident.countDocuments = () => Promise.reject(new Error('Simulated database failure'));

    try {
      const res = await request(app)
        .get('/api/v1/dashboard/summary')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(500);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INTERNAL_ERROR');
    } finally {
      Incident.countDocuments = originalFind;
    }
  });

  it('returns 503 on /health when Mongoose connection state is disconnected', async () => {
    const spy = vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(0);

    try {
      const res = await request(app).get('/api/v1/health');
      expect(res.status).toBe(503);
      expect(res.body.data.status).toBe('degraded');
    } finally {
      spy.mockRestore();
    }
  });

  it('includes the entire UTC YYYY-MM-DD endDate and excludes the following day', async () => {
    const base = {
      title: 'Date inclusivity regression check',
      description: 'Testing UTC end-of-day inclusivity on date-only filters.',
      severity: 'high',
      category: 'database_outage',
      affectedService: 'orders-db',
      reportedBy: engUser._id,
    };

    await Incident.create([
      { ...base, incidentId: 'INC-2001', createdAt: new Date('2026-06-15T00:00:00.000Z') },
      { ...base, incidentId: 'INC-2002', createdAt: new Date('2026-06-15T23:59:59.999Z') },
      { ...base, incidentId: 'INC-2003', createdAt: new Date('2026-06-16T00:00:00.000Z') },
    ]);

    const res = await request(app)
      .get('/api/v1/incidents?startDate=2026-06-15&endDate=2026-06-15')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.meta.total).toBe(2);
    expect(res.body.data.map((i) => i.incidentId).sort()).toEqual(['INC-2001', 'INC-2002']);

    const sev = await request(app)
      .get('/api/v1/analytics/severity?startDate=2026-06-15&endDate=2026-06-15')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(sev.status).toBe(200);
    expect(sev.body.data.total).toBe(2);
  });
});
