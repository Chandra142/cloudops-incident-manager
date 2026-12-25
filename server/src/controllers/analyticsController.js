import { getRecentActivity } from '../services/activityService.js';
import {
  getDashboardSummary,
  getEngineerWorkload,
  getIncidentTrends,
  getResolutionAnalytics,
  getSeverityDistribution,
  getStatusDistribution,
} from '../services/analyticsService.js';
import { sendSuccess } from '../utils/response.js';

export async function dashboardSummary(_req, res) {
  const data = await getDashboardSummary();
  return sendSuccess(res, { data });
}

export async function dashboardActivity(req, res) {
  const limit = req.validated?.query?.limit || 12;
  const data = await getRecentActivity(limit);
  return sendSuccess(res, { data });
}

export async function severity(req, res) {
  const data = await getSeverityDistribution(req.validated?.query || {});
  return sendSuccess(res, { data });
}

export async function status(req, res) {
  const data = await getStatusDistribution(req.validated?.query || {});
  return sendSuccess(res, { data });
}

export async function trends(req, res) {
  const data = await getIncidentTrends(req.validated?.query || {});
  return sendSuccess(res, { data });
}

export async function resolution(req, res) {
  const data = await getResolutionAnalytics(req.validated?.query || {});
  return sendSuccess(res, { data });
}

export async function workload(req, res) {
  const data = await getEngineerWorkload(req.validated?.query || {});
  return sendSuccess(res, { data });
}
