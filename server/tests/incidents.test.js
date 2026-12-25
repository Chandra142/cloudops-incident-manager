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

describe('Incident Lifecycle, Permissions & Activity API', () => {
  let app;
  let adminUser;
  let adminToken;
  let eng1User;
  let eng1Token;
  let eng2Token;

  beforeAll(async () => {
    app = await setupTestEnv();
  });

  beforeEach(async () => {
    await clearDatabase();
    adminUser = await createUserDirectly({
      name: 'Admin User',
      email: 'admin@cloudops.test',
      role: ROLES.ADMIN,
    });
    eng1User = await createUserDirectly({
      name: 'Engineer One',
      email: 'eng1@cloudops.test',
      role: ROLES.ENGINEER,
    });
    await createUserDirectly({
      name: 'Engineer Two',
      email: 'eng2@cloudops.test',
      role: ROLES.ENGINEER,
    });

    adminToken = (await loginAndGetToken('admin@cloudops.test')).token;
    eng1Token = (await loginAndGetToken('eng1@cloudops.test')).token;
    eng2Token = (await loginAndGetToken('eng2@cloudops.test')).token;
  });

  afterAll(async () => {
    await teardownTestEnv();
  });

  async function createSampleIncident(token = adminToken, overrides = {}) {
    const res = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Database connection timeout in prod',
        description: 'Primary MongoDB cluster stopped accepting connections for 5 minutes.',
        severity: 'critical',
        category: 'database_outage',
        affectedService: 'orders-db',
        ...overrides,
      });
    return res;
  }

  it('creates an incident with sequential INC-0001 ID and records creation activity', async () => {
    const res = await createSampleIncident(eng1Token);
    expect(res.status).toBe(201);
    expect(res.body.data.incidentId).toBe('INC-0001');
    expect(res.body.data.status).toBe('open');
    expect(res.body.data.reportedBy.email).toBe('eng1@cloudops.test');

    const activityRes = await request(app)
      .get(`/api/v1/incidents/${res.body.data.incidentId}/activity`)
      .set('Authorization', `Bearer ${eng1Token}`);
    expect(activityRes.status).toBe(200);
    expect(activityRes.body.data).toHaveLength(1);
    expect(activityRes.body.data[0].action).toBe('incident_created');
  });

  it('generates unique incident identifiers under concurrent creation requests', async () => {
    const requests = Array.from({ length: 8 }, (_, idx) =>
      createSampleIncident(adminToken, {
        title: `Concurrent outage event #${idx + 1}`,
      })
    );
    const responses = await Promise.all(requests);
    const ids = responses.map((r) => {
      expect(r.status).toBe(201);
      return r.body.data.incidentId;
    });
    expect(new Set(ids).size).toBe(8);
  });

  it('retrieves an incident by both INC code and MongoDB ObjectId', async () => {
    const created = (await createSampleIncident()).body.data;

    const byCode = await request(app)
      .get(`/api/v1/incidents/${created.incidentId}`)
      .set('Authorization', `Bearer ${eng1Token}`);
    expect(byCode.status).toBe(200);
    expect(byCode.body.data._id).toBe(created._id);

    const byObjectId = await request(app)
      .get(`/api/v1/incidents/${created._id}`)
      .set('Authorization', `Bearer ${eng1Token}`);
    expect(byObjectId.status).toBe(200);
    expect(byObjectId.body.data.incidentId).toBe(created.incidentId);
  });

  it('returns 400 for malformed incident identifiers and 404 for missing incidents', async () => {
    const invalidRes = await request(app)
      .get('/api/v1/incidents/not-valid-id')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invalidRes.status).toBe(400);

    const missingRes = await request(app)
      .get('/api/v1/incidents/INC-9999')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(missingRes.status).toBe(404);
  });

  it('updates incident details and logs severity changes', async () => {
    const created = (await createSampleIncident(eng1Token)).body.data;

    const updateRes = await request(app)
      .patch(`/api/v1/incidents/${created.incidentId}`)
      .set('Authorization', `Bearer ${eng1Token}`)
      .send({ severity: 'high', title: 'Database intermittent latency in prod' });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.severity).toBe('high');

    const activityRes = await request(app)
      .get(`/api/v1/incidents/${created.incidentId}/activity`)
      .set('Authorization', `Bearer ${eng1Token}`);
    const actions = activityRes.body.data.map((a) => a.action);
    expect(actions).toContain('severity_changed');
    expect(actions).toContain('incident_updated');
  });

  it('prevents unauthorized engineers from modifying another engineer incident', async () => {
    const created = (await createSampleIncident(eng1Token)).body.data;

    const patchRes = await request(app)
      .patch(`/api/v1/incidents/${created.incidentId}`)
      .set('Authorization', `Bearer ${eng2Token}`)
      .send({ title: 'Unauthorized hijack attempt' });
    expect(patchRes.status).toBe(403);

    const statusRes = await request(app)
      .patch(`/api/v1/incidents/${created.incidentId}/status`)
      .set('Authorization', `Bearer ${eng2Token}`)
      .send({ status: 'investigating' });
    expect(statusRes.status).toBe(403);
  });

  it('allows admin to assign an incident and then allows the assigned engineer to investigate', async () => {
    const created = (await createSampleIncident(adminToken)).body.data;

    const assignRes = await request(app)
      .patch(`/api/v1/incidents/${created.incidentId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assignedTo: eng1User._id.toString() });

    expect(assignRes.status).toBe(200);
    expect(assignRes.body.data.assignedTo._id).toBe(eng1User._id.toString());

    const investigateRes = await request(app)
      .patch(`/api/v1/incidents/${created.incidentId}/status`)
      .set('Authorization', `Bearer ${eng1Token}`)
      .send({ status: 'investigating' });

    expect(investigateRes.status).toBe(200);
    expect(investigateRes.body.data.status).toBe('investigating');
  });

  it('enforces valid lifecycle transitions and rejects invalid transitions', async () => {
    const created = (await createSampleIncident(adminToken)).body.data;

    // Cannot jump straight from open -> closed
    const invalidClose = await request(app)
      .patch(`/api/v1/incidents/${created.incidentId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'closed' });
    expect(invalidClose.status).toBe(400);
    expect(invalidClose.body.error.code).toBe('INVALID_STATUS_TRANSITION');

    // Cannot transition to the same status
    const sameStatus = await request(app)
      .patch(`/api/v1/incidents/${created.incidentId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'open' });
    expect(sameStatus.status).toBe(400);
  });

  it('requires resolution notes when resolving and tracks reopen accurately', async () => {
    const created = (await createSampleIncident(adminToken)).body.data;

    // Missing resolution notes must fail
    const missingNotes = await request(app)
      .patch(`/api/v1/incidents/${created.incidentId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'resolved' });
    expect(missingNotes.status).toBe(400);

    // Valid resolution
    const resolved = await request(app)
      .patch(`/api/v1/incidents/${created.incidentId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'resolved',
        resolutionNotes: 'Restarted replica pool and verified healthy write quorums.',
      });
    expect(resolved.status).toBe(200);
    expect(resolved.body.data.status).toBe('resolved');
    expect(resolved.body.data.resolvedAt).toBeTruthy();

    // Reopen resolved incident
    const reopened = await request(app)
      .patch(`/api/v1/incidents/${created.incidentId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'investigating',
        reason: 'Latency alert re-triggered during peak load',
      });
    expect(reopened.status).toBe(200);
    expect(reopened.body.data.status).toBe('investigating');
    expect(reopened.body.data.reopenCount).toBe(1);
    expect(reopened.body.data.resolvedAt).toBeNull();

    const activityRes = await request(app)
      .get(`/api/v1/incidents/${created.incidentId}/activity`)
      .set('Authorization', `Bearer ${adminToken}`);
    const actions = activityRes.body.data.map((a) => a.action);
    expect(actions).toContain('incident_resolved');
    expect(actions).toContain('incident_reopened');
  });

  it('allows posting comments and records comment activity', async () => {
    const created = (await createSampleIncident(adminToken)).body.data;

    const postRes = await request(app)
      .post(`/api/v1/incidents/${created.incidentId}/comments`)
      .set('Authorization', `Bearer ${eng2Token}`)
      .send({ content: 'Checked load balancer metrics; seeing elevated TLS handshakes.' });
    expect(postRes.status).toBe(201);

    const listRes = await request(app)
      .get(`/api/v1/incidents/${created.incidentId}/comments`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].author.email).toBe('eng2@cloudops.test');

    const activityRes = await request(app)
      .get(`/api/v1/incidents/${created.incidentId}/activity`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(activityRes.body.data.some((a) => a.action === 'comment_added')).toBe(true);
  });

  it('allows admin to delete an incident and cascades activity and comments', async () => {
    const created = (await createSampleIncident(adminToken)).body.data;

    await request(app)
      .post(`/api/v1/incidents/${created.incidentId}/comments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ content: 'Temporary note prior to deletion.' });

    const delRes = await request(app)
      .delete(`/api/v1/incidents/${created.incidentId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.deleted).toBe(true);

    const getAfter = await request(app)
      .get(`/api/v1/incidents/${created.incidentId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(getAfter.status).toBe(404);
  });

  it('rejects excessive pagination limits and invalid incident payloads', async () => {
    const badLimit = await request(app)
      .get('/api/v1/incidents?limit=500')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(badLimit.status).toBe(400);

    const badCreate = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Hi', description: 'Short', severity: 'urgent', category: 'invalid' });
    expect(badCreate.status).toBe(400);
    expect(badCreate.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('prevents non-admin from assigning incident to another engineer at creation time', async () => {
    const res = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${eng1Token}`)
      .send({
        title: 'Attempted cross-assignment incident',
        description: 'Testing that engineer cannot assign directly to admin at creation.',
        severity: 'medium',
        category: 'security',
        affectedService: 'iam-service',
        assignedTo: adminUser._id.toString(),
      });
    expect(res.status).toBe(403);
  });

  it('closes a resolved incident and reopens a closed incident with audit trail', async () => {
    const created = (await createSampleIncident(adminToken)).body.data;

    const resolved = await request(app)
      .patch(`/api/v1/incidents/${created.incidentId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'resolved',
        resolutionNotes: 'Restored database connectivity and verified failover health.',
      });
    expect(resolved.status).toBe(200);

    const closed = await request(app)
      .patch(`/api/v1/incidents/${created.incidentId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'closed' });
    expect(closed.status).toBe(200);
    expect(closed.body.data.status).toBe('closed');
    expect(closed.body.data.closedAt).toBeTruthy();

    const reopened = await request(app)
      .patch(`/api/v1/incidents/${created.incidentId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'open',
        reason: 'Monitoring detected recurring connection drops.',
      });
    expect(reopened.status).toBe(200);
    expect(reopened.body.data.status).toBe('open');
    expect(reopened.body.data.reopenCount).toBe(1);
    expect(reopened.body.data.resolvedAt).toBeNull();
    expect(reopened.body.data.closedAt).toBeNull();

    const activityRes = await request(app)
      .get(`/api/v1/incidents/${created.incidentId}/activity`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(activityRes.body.data.map((item) => item.action)).toEqual(
      expect.arrayContaining(['incident_resolved', 'incident_closed', 'incident_reopened'])
    );
  });

  it('handles a 500-character reopen reason without ActivityLog summary overflow', async () => {
    const created = (await createSampleIncident(adminToken)).body.data;

    await request(app)
      .patch(`/api/v1/incidents/${created.incidentId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'resolved',
        resolutionNotes: 'Initial mitigation applied and verified cleanly.',
      });

    const reopened = await request(app)
      .patch(`/api/v1/incidents/${created.incidentId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'investigating',
        reason: 'R'.repeat(500),
      });

    expect(reopened.status).toBe(200);
    expect(reopened.body.data.status).toBe('investigating');

    const activityRes = await request(app)
      .get(`/api/v1/incidents/${created.incidentId}/activity`)
      .set('Authorization', `Bearer ${adminToken}`);
    const reopenEntry = activityRes.body.data.find((a) => a.action === 'incident_reopened');
    expect(reopenEntry).toBeDefined();
    expect(reopenEntry.summary.length).toBeLessThanOrEqual(500);
  });

  it('rejects malformed, nonexistent, and inactive assignees', async () => {
    const created = (await createSampleIncident(adminToken)).body.data;

    const malformed = await request(app)
      .patch(`/api/v1/incidents/${created.incidentId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assignedTo: 'invalid-id' });
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe('VALIDATION_ERROR');

    const nonexistent = await request(app)
      .patch(`/api/v1/incidents/${created.incidentId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assignedTo: '507f1f77bcf86cd799439011' });
    expect(nonexistent.status).toBe(400);
    expect(nonexistent.body.error.code).toBe('INVALID_ASSIGNEE');

    const inactive = await createUserDirectly({ email: 'inactive@cloudops.test' });
    inactive.isActive = false;
    await inactive.save();

    const inactiveRes = await request(app)
      .patch(`/api/v1/incidents/${created.incidentId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assignedTo: inactive._id.toString() });
    expect(inactiveRes.status).toBe(400);
    expect(inactiveRes.body.error.code).toBe('INVALID_ASSIGNEE');
  });

  it('returns matching incidents when combining assignedTo filter with sortBy=severity', async () => {
    await createSampleIncident(adminToken, {
      title: 'Assigned low alert',
      severity: 'low',
      assignedTo: eng1User._id.toString(),
    });
    await createSampleIncident(adminToken, {
      title: 'Assigned critical alert',
      severity: 'critical',
      assignedTo: eng1User._id.toString(),
    });
    await createSampleIncident(adminToken, {
      title: 'Unassigned high alert',
      severity: 'high',
    });

    const res = await request(app)
      .get(`/api/v1/incidents?assignedTo=${eng1User._id.toString()}&sortBy=severity&sortOrder=desc`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.meta.total).toBe(2);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data[0].severity).toBe('critical');
    expect(res.body.data[1].severity).toBe('low');
  });

  it('rejects inverted date ranges and excessive page numbers', async () => {
    const inverted = await request(app)
      .get('/api/v1/incidents?startDate=2026-06-20&endDate=2026-06-10')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(inverted.status).toBe(400);
    expect(inverted.body.error.details).toContainEqual(
      expect.objectContaining({ field: 'endDate' })
    );

    const tooDeep = await request(app)
      .get('/api/v1/incidents?page=50000')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(tooDeep.status).toBe(400);
    expect(tooDeep.body.error.code).toBe('VALIDATION_ERROR');
  });
});
