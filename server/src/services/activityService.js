import { ActivityLog } from '../models/index.js';

export async function recordActivity({
  incidentId,
  userId,
  action,
  previousValue = null,
  updatedValue = null,
  summary,
}) {
  return ActivityLog.create({
    incident: incidentId,
    user: userId,
    action,
    previousValue,
    updatedValue,
    summary,
  });
}

export async function getIncidentActivity(incidentObjectId) {
  return ActivityLog.find({ incident: incidentObjectId })
    .sort({ createdAt: -1 })
    .populate('user', 'name email role title')
    .lean();
}

export async function getRecentActivity(limit = 12) {
  return ActivityLog.find({})
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('user', 'name email role title')
    .populate('incident', 'incidentId title severity status')
    .lean();
}
