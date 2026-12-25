import { Incident, User } from '../models/index.js';
import {
  ACTIVE_STATUSES,
  SEVERITIES,
  SEVERITY_VALUES,
  STATUSES,
  STATUS_VALUES,
} from '../utils/constants.js';

function buildDateRangeFilter(query = {}, field = 'createdAt') {
  const filter = {};
  if (query.startDate) {
    filter.$gte = new Date(query.startDate);
  } else if (query.days) {
    const start = new Date();
    start.setUTCDate(start.getUTCDate() - query.days);
    start.setUTCHours(0, 0, 0, 0);
    filter.$gte = start;
  }

  if (query.endDate) {
    const end = new Date(query.endDate);
    if (/^\d{4}-\d{2}-\d{2}$/.test(query.endDate)) {
      end.setUTCHours(23, 59, 59, 999);
    }
    filter.$lte = end;
  }

  return Object.keys(filter).length > 0 ? { [field]: filter } : {};
}

function roundToOneDecimal(value) {
  return Math.round(value * 10) / 10;
}

export async function getDashboardSummary() {
  const [
    totalIncidents,
    activeIncidents,
    criticalIncidents,
    resolvedIncidents,
    unassignedIncidents,
    mttrAgg,
    recentIncidents,
  ] = await Promise.all([
    Incident.countDocuments({}),
    Incident.countDocuments({ status: { $in: ACTIVE_STATUSES } }),
    Incident.countDocuments({
      severity: SEVERITIES.CRITICAL,
      status: { $in: ACTIVE_STATUSES },
    }),
    Incident.countDocuments({ status: { $in: [STATUSES.RESOLVED, STATUSES.CLOSED] } }),
    Incident.countDocuments({ assignedTo: null, status: { $in: ACTIVE_STATUSES } }),
    Incident.aggregate([
      {
        $match: {
          resolvedAt: { $ne: null },
        },
      },
      {
        $project: {
          durationMs: { $subtract: ['$resolvedAt', '$createdAt'] },
        },
      },
      {
        $match: {
          durationMs: { $gte: 0 },
        },
      },
      {
        $group: {
          _id: null,
          avgMs: { $avg: '$durationMs' },
          resolvedCountWithTimestamp: { $sum: 1 },
        },
      },
    ]),
    Incident.find({})
      .sort({ createdAt: -1 })
      .limit(6)
      .populate('reportedBy', 'name email role')
      .populate('assignedTo', 'name email role')
      .lean(),
  ]);

  const mttrStats = mttrAgg[0] || null;
  const mttrHours =
    mttrStats && mttrStats.avgMs !== null
      ? roundToOneDecimal(mttrStats.avgMs / (1000 * 60 * 60))
      : null;
  const mttrMinutes =
    mttrStats && mttrStats.avgMs !== null ? Math.round(mttrStats.avgMs / (1000 * 60)) : null;

  return {
    totalIncidents,
    activeIncidents,
    criticalIncidents,
    resolvedIncidents,
    unassignedIncidents,
    mttrHours,
    mttrMinutes,
    resolvedCountWithTimestamp: mttrStats?.resolvedCountWithTimestamp || 0,
    resolutionRate:
      totalIncidents > 0 ? roundToOneDecimal((resolvedIncidents / totalIncidents) * 100) : 0,
    recentIncidents,
  };
}

export async function getSeverityDistribution(query = {}) {
  const match = buildDateRangeFilter(query, 'createdAt');
  const rows = await Incident.aggregate([
    { $match: match },
    { $group: { _id: '$severity', count: { $sum: 1 } } },
  ]);

  const map = new Map(rows.map((r) => [r._id, r.count]));
  const total = rows.reduce((sum, r) => sum + r.count, 0);

  return {
    total,
    items: SEVERITY_VALUES.map((severity) => ({
      severity,
      count: map.get(severity) || 0,
      percentage: total > 0 ? roundToOneDecimal(((map.get(severity) || 0) / total) * 100) : 0,
    })),
  };
}

export async function getStatusDistribution(query = {}) {
  const match = buildDateRangeFilter(query, 'createdAt');
  const rows = await Incident.aggregate([
    { $match: match },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  const map = new Map(rows.map((r) => [r._id, r.count]));
  const total = rows.reduce((sum, r) => sum + r.count, 0);

  return {
    total,
    items: STATUS_VALUES.map((status) => ({
      status,
      count: map.get(status) || 0,
      percentage: total > 0 ? roundToOneDecimal(((map.get(status) || 0) / total) * 100) : 0,
    })),
  };
}

function generateDayBuckets(startDate, endDate) {
  const buckets = [];
  const cursor = new Date(startDate);
  cursor.setUTCHours(0, 0, 0, 0);
  const limit = new Date(endDate);
  limit.setUTCHours(0, 0, 0, 0);

  // Cap buckets to keep chart payloads bounded (max 366 days)
  let safety = 0;
  while (cursor <= limit && safety < 366) {
    buckets.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    safety += 1;
  }
  return buckets;
}

export async function getIncidentTrends(query = {}) {
  const days = query.days || 30;
  const endDate = query.endDate ? new Date(query.endDate) : new Date();
  const startDate = query.startDate ? new Date(query.startDate) : new Date(endDate);
  if (!query.startDate) {
    startDate.setUTCDate(startDate.getUTCDate() - (days - 1));
  }
  startDate.setUTCHours(0, 0, 0, 0);
  const rangeEnd = new Date(endDate);
  rangeEnd.setUTCHours(23, 59, 59, 999);

  const [createdRows, resolvedRows] = await Promise.all([
    Incident.aggregate([
      { $match: { createdAt: { $gte: startDate, $lte: rangeEnd } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          created: { $sum: 1 },
          critical: { $sum: { $cond: [{ $eq: ['$severity', SEVERITIES.CRITICAL] }, 1, 0] } },
        },
      },
    ]),
    Incident.aggregate([
      { $match: { resolvedAt: { $gte: startDate, $lte: rangeEnd } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$resolvedAt' } },
          resolved: { $sum: 1 },
        },
      },
    ]),
  ]);

  const createdMap = new Map(createdRows.map((r) => [r._id, r]));
  const resolvedMap = new Map(resolvedRows.map((r) => [r._id, r.resolved]));

  const points = generateDayBuckets(startDate, rangeEnd).map((date) => ({
    date,
    created: createdMap.get(date)?.created || 0,
    critical: createdMap.get(date)?.critical || 0,
    resolved: resolvedMap.get(date) || 0,
  }));

  return {
    startDate: startDate.toISOString(),
    endDate: rangeEnd.toISOString(),
    points,
  };
}

export async function getResolutionAnalytics(query = {}) {
  const createdMatch = buildDateRangeFilter(query, 'createdAt');
  const resolvedMatch = {
    ...createdMatch,
    resolvedAt: { $ne: null },
  };

  const [summaryRows, serviceRows, categoryRows, dailyResolutionRows] = await Promise.all([
    Incident.aggregate([
      { $match: resolvedMatch },
      {
        $project: {
          durationHours: {
            $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 1000 * 60 * 60],
          },
          severity: 1,
        },
      },
      { $match: { durationHours: { $gte: 0 } } },
      {
        $group: {
          _id: null,
          avgHours: { $avg: '$durationHours' },
          minHours: { $min: '$durationHours' },
          maxHours: { $max: '$durationHours' },
          count: { $sum: 1 },
        },
      },
    ]),
    Incident.aggregate([
      { $match: createdMatch },
      {
        $group: {
          _id: '$affectedService',
          total: { $sum: 1 },
          active: {
            $sum: { $cond: [{ $in: ['$status', ACTIVE_STATUSES] }, 1, 0] },
          },
          resolved: {
            $sum: {
              $cond: [{ $in: ['$status', [STATUSES.RESOLVED, STATUSES.CLOSED]] }, 1, 0],
            },
          },
        },
      },
      { $sort: { total: -1 } },
      { $limit: 10 },
    ]),
    Incident.aggregate([
      { $match: createdMatch },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Incident.aggregate([
      { $match: resolvedMatch },
      {
        $project: {
          date: { $dateToString: { format: '%Y-%m-%d', date: '$resolvedAt' } },
          durationHours: {
            $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 1000 * 60 * 60],
          },
        },
      },
      { $match: { durationHours: { $gte: 0 } } },
      {
        $group: {
          _id: '$date',
          resolved: { $sum: 1 },
          avgHours: { $avg: '$durationHours' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const summary = summaryRows[0];
  return {
    averageResolutionHours: summary ? roundToOneDecimal(summary.avgHours) : null,
    minResolutionHours: summary ? roundToOneDecimal(summary.minHours) : null,
    maxResolutionHours: summary ? roundToOneDecimal(summary.maxHours) : null,
    resolvedCount: summary?.count || 0,
    byService: serviceRows.map((row) => ({
      service: row._id,
      total: row.total,
      active: row.active,
      resolved: row.resolved,
    })),
    byCategory: categoryRows.map((row) => ({
      category: row._id,
      count: row.count,
    })),
    dailyTrend: dailyResolutionRows.map((row) => ({
      date: row._id,
      resolved: row.resolved,
      avgHours: roundToOneDecimal(row.avgHours),
    })),
  };
}

export async function getEngineerWorkload(query = {}) {
  const dateFilter = buildDateRangeFilter(query, 'createdAt');

  const [users, rows] = await Promise.all([
    User.find({ isActive: true })
      .select('name email role title department')
      .sort({ name: 1 })
      .lean(),
    Incident.aggregate([
      { $match: { ...dateFilter, assignedTo: { $ne: null } } },
      {
        $group: {
          _id: '$assignedTo',
          total: { $sum: 1 },
          active: {
            $sum: { $cond: [{ $in: ['$status', ACTIVE_STATUSES] }, 1, 0] },
          },
          resolved: {
            $sum: {
              $cond: [{ $in: ['$status', [STATUSES.RESOLVED, STATUSES.CLOSED]] }, 1, 0],
            },
          },
          critical: {
            $sum: {
              $cond: [{ $eq: ['$severity', SEVERITIES.CRITICAL] }, 1, 0],
            },
          },
        },
      },
    ]),
  ]);

  const rowMap = new Map(rows.map((r) => [r._id.toString(), r]));

  return users.map((user) => {
    const stats = rowMap.get(user._id.toString()) || {
      total: 0,
      active: 0,
      resolved: 0,
      critical: 0,
    };
    return {
      userId: user._id,
      name: user.name,
      role: user.role,
      title: user.title,
      total: stats.total,
      active: stats.active,
      resolved: stats.resolved,
      critical: stats.critical,
    };
  });
}
