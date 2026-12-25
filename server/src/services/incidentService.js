import mongoose from 'mongoose';
import { ActivityLog, Comment, Counter, Incident, User } from '../models/index.js';
import { badRequest, forbidden, notFound } from '../utils/AppError.js';
import {
  ACTIVITY_ACTIONS,
  ALLOWED_STATUS_TRANSITIONS,
  ROLES,
  SEVERITIES,
  SEVERITY_LABELS,
  STATUSES,
  STATUS_LABELS,
} from '../utils/constants.js';
import { escapeRegex, isIncidentCode, isValidObjectId } from '../utils/sanitize.js';
import { recordActivity } from './activityService.js';

const USER_PUBLIC_FIELDS = 'name email role title department';

const SEVERITY_SORT_RANK = {
  [SEVERITIES.CRITICAL]: 4,
  [SEVERITIES.HIGH]: 3,
  [SEVERITIES.MEDIUM]: 2,
  [SEVERITIES.LOW]: 1,
};

function formatIncidentCode(seq) {
  return `INC-${String(seq).padStart(4, '0')}`;
}

export function canUserModifyIncident(user, incident) {
  if (!user || !incident) {
    return false;
  }
  if (user.role === ROLES.ADMIN) {
    return true;
  }
  const reporterId = incident.reportedBy?._id?.toString() || incident.reportedBy?.toString();
  const assigneeId = incident.assignedTo?._id?.toString() || incident.assignedTo?.toString();
  const currentUserId = user._id.toString();

  return reporterId === currentUserId || (Boolean(assigneeId) && assigneeId === currentUserId);
}

export async function resolveIncidentByIdentifier(identifier, { populate = true } = {}) {
  const trimmed = String(identifier).trim();
  let query;

  if (isIncidentCode(trimmed)) {
    query = Incident.findOne({ incidentId: trimmed.toUpperCase() });
  } else if (isValidObjectId(trimmed)) {
    query = Incident.findById(trimmed);
  } else {
    throw badRequest('Invalid incident identifier', 'INVALID_INCIDENT_ID');
  }

  if (populate) {
    query = query
      .populate('reportedBy', USER_PUBLIC_FIELDS)
      .populate('assignedTo', USER_PUBLIC_FIELDS);
  }

  const incident = await query;
  if (!incident) {
    throw notFound(`Incident "${trimmed}" not found`, 'INCIDENT_NOT_FOUND');
  }

  return incident;
}

function buildIncidentFilter(queryParams) {
  const filter = {};

  if (queryParams.severity) {
    filter.severity = queryParams.severity;
  }
  if (queryParams.status) {
    filter.status = queryParams.status;
  }
  if (queryParams.category) {
    filter.category = queryParams.category;
  }
  if (queryParams.affectedService) {
    filter.affectedService = new RegExp(escapeRegex(queryParams.affectedService), 'i');
  }
  if (queryParams.assignedTo) {
    filter.assignedTo =
      queryParams.assignedTo === 'unassigned'
        ? null
        : new mongoose.Types.ObjectId(queryParams.assignedTo);
  }
  if (queryParams.startDate || queryParams.endDate) {
    filter.createdAt = {};
    if (queryParams.startDate) {
      filter.createdAt.$gte = new Date(queryParams.startDate);
    }
    if (queryParams.endDate) {
      const end = new Date(queryParams.endDate);
      // Include the entire end day when a date-only string like YYYY-MM-DD is provided
      if (/^\d{4}-\d{2}-\d{2}$/.test(queryParams.endDate)) {
        end.setUTCHours(23, 59, 59, 999);
      }
      filter.createdAt.$lte = end;
    }
  }
  if (queryParams.search) {
    const safeRegex = new RegExp(escapeRegex(queryParams.search), 'i');
    filter.$or = [{ title: safeRegex }, { incidentId: safeRegex }, { affectedService: safeRegex }];
  }

  return filter;
}

export async function listIncidents(queryParams) {
  const { page, limit, sortBy, sortOrder } = queryParams;
  const filter = buildIncidentFilter(queryParams);
  const direction = sortOrder === 'asc' ? 1 : -1;
  const skip = (page - 1) * limit;

  const total = await Incident.countDocuments(filter);

  let incidents;
  if (sortBy === 'severity') {
    const allMatching = await Incident.aggregate([
      { $match: filter },
      {
        $addFields: {
          severityRank: {
            $switch: {
              branches: Object.entries(SEVERITY_SORT_RANK).map(([key, rank]) => ({
                case: { $eq: ['$severity', key] },
                then: rank,
              })),
              default: 0,
            },
          },
        },
      },
      { $sort: { severityRank: direction, createdAt: -1, _id: -1 } },
      { $skip: skip },
      { $limit: limit },
      { $project: { _id: 1 } },
    ]);
    const orderedIds = allMatching.map((doc) => doc._id);
    const docs = await Incident.find({ _id: { $in: orderedIds } })
      .populate('reportedBy', USER_PUBLIC_FIELDS)
      .populate('assignedTo', USER_PUBLIC_FIELDS)
      .lean();
    const docMap = new Map(docs.map((doc) => [doc._id.toString(), doc]));
    incidents = orderedIds.map((id) => docMap.get(id.toString())).filter(Boolean);
  } else {
    incidents = await Incident.find(filter)
      .sort({ [sortBy]: direction, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate('reportedBy', USER_PUBLIC_FIELDS)
      .populate('assignedTo', USER_PUBLIC_FIELDS)
      .lean();
  }

  const totalPages = total === 0 ? 1 : Math.ceil(total / limit);

  return {
    items: incidents,
    meta: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
}

export async function createIncident(data, actor) {
  let assignee = null;

  if (data.assignedTo) {
    // Only admins can assign incidents to other engineers at creation time
    if (actor.role !== ROLES.ADMIN && data.assignedTo !== actor._id.toString()) {
      throw forbidden('Only administrators can assign incidents to other engineers');
    }
    assignee = await User.findById(data.assignedTo).select(`${USER_PUBLIC_FIELDS} isActive`);
    if (!assignee || !assignee.isActive) {
      throw badRequest('Selected assignee does not exist or is inactive', 'INVALID_ASSIGNEE');
    }
  }

  const nextSeq = await Counter.getNextSequence('incident');
  const incidentId = formatIncidentCode(nextSeq);

  const incident = await Incident.create({
    incidentId,
    title: data.title,
    description: data.description,
    severity: data.severity,
    status: STATUSES.OPEN,
    category: data.category,
    affectedService: data.affectedService,
    reportedBy: actor._id,
    assignedTo: assignee ? assignee._id : null,
  });

  await recordActivity({
    incidentId: incident._id,
    userId: actor._id,
    action: ACTIVITY_ACTIONS.INCIDENT_CREATED,
    updatedValue: {
      incidentId: incident.incidentId,
      severity: incident.severity,
      status: incident.status,
    },
    summary: `Created ${incident.incidentId} with ${SEVERITY_LABELS[incident.severity]} severity`,
  });

  if (assignee) {
    await recordActivity({
      incidentId: incident._id,
      userId: actor._id,
      action: ACTIVITY_ACTIONS.INCIDENT_ASSIGNED,
      previousValue: null,
      updatedValue: assignee.name,
      summary: `Assigned incident to ${assignee.name}`,
    });
  }

  return Incident.findById(incident._id)
    .populate('reportedBy', USER_PUBLIC_FIELDS)
    .populate('assignedTo', USER_PUBLIC_FIELDS)
    .lean();
}

export async function updateIncident(identifier, updates, actor) {
  const incident = await resolveIncidentByIdentifier(identifier, { populate: false });

  if (!canUserModifyIncident(actor, incident)) {
    throw forbidden('You can only edit incidents you reported or are assigned to');
  }

  const previousSeverity = incident.severity;
  const changedFields = [];

  for (const field of ['title', 'description', 'severity', 'category', 'affectedService']) {
    if (updates[field] !== undefined && updates[field] !== incident[field]) {
      changedFields.push(field);
      incident[field] = updates[field];
    }
  }

  if (changedFields.length === 0) {
    return resolveIncidentByIdentifier(incident._id.toString());
  }

  await incident.save();

  if (changedFields.includes('severity')) {
    await recordActivity({
      incidentId: incident._id,
      userId: actor._id,
      action: ACTIVITY_ACTIONS.SEVERITY_CHANGED,
      previousValue: previousSeverity,
      updatedValue: incident.severity,
      summary: `Changed severity from ${SEVERITY_LABELS[previousSeverity]} to ${SEVERITY_LABELS[incident.severity]}`,
    });
  }

  const otherFields = changedFields.filter((field) => field !== 'severity');
  if (otherFields.length > 0) {
    await recordActivity({
      incidentId: incident._id,
      userId: actor._id,
      action: ACTIVITY_ACTIONS.INCIDENT_UPDATED,
      previousValue: null,
      updatedValue: otherFields.join(', '),
      summary: `Updated incident fields: ${otherFields.join(', ')}`,
    });
  }

  return resolveIncidentByIdentifier(incident._id.toString());
}

export async function updateIncidentStatus(
  identifier,
  { status: nextStatus, resolutionNotes, reason },
  actor
) {
  const incident = await resolveIncidentByIdentifier(identifier, { populate: false });

  if (!canUserModifyIncident(actor, incident)) {
    throw forbidden('You can only update status for incidents you reported or are assigned to');
  }

  const currentStatus = incident.status;
  if (currentStatus === nextStatus) {
    throw badRequest(
      `Incident is already in "${STATUS_LABELS[currentStatus]}" status`,
      'INVALID_STATUS_TRANSITION'
    );
  }

  const allowedNext = ALLOWED_STATUS_TRANSITIONS[currentStatus] || [];
  if (!allowedNext.includes(nextStatus)) {
    throw badRequest(
      `Cannot transition incident from "${STATUS_LABELS[currentStatus]}" to "${STATUS_LABELS[nextStatus]}"`,
      'INVALID_STATUS_TRANSITION'
    );
  }

  const isResolving = nextStatus === STATUSES.RESOLVED;
  const isClosing = nextStatus === STATUSES.CLOSED;
  const isReopening =
    (currentStatus === STATUSES.RESOLVED || currentStatus === STATUSES.CLOSED) &&
    (nextStatus === STATUSES.OPEN || nextStatus === STATUSES.INVESTIGATING);

  if (isResolving) {
    const notes = resolutionNotes?.trim() || '';
    if (notes.length < 10) {
      throw badRequest(
        'Resolution notes of at least 10 characters are required when resolving an incident',
        'RESOLUTION_NOTES_REQUIRED'
      );
    }
    incident.resolutionNotes = notes;
    incident.resolvedAt = new Date();
    incident.closedAt = null;
  } else if (isClosing) {
    incident.closedAt = new Date();
  } else if (isReopening) {
    incident.reopenCount = (incident.reopenCount || 0) + 1;
    incident.lastReopenedAt = new Date();
    incident.resolvedAt = null;
    incident.closedAt = null;
  }

  incident.status = nextStatus;
  await incident.save();

  let action = ACTIVITY_ACTIONS.STATUS_CHANGED;
  let summary = `Changed status from ${STATUS_LABELS[currentStatus]} to ${STATUS_LABELS[nextStatus]}`;

  if (isResolving) {
    action = ACTIVITY_ACTIONS.INCIDENT_RESOLVED;
    summary = `Resolved incident (${STATUS_LABELS[currentStatus]} -> Resolved)`;
  } else if (isClosing) {
    action = ACTIVITY_ACTIONS.INCIDENT_CLOSED;
    summary = 'Closed resolved incident';
  } else if (isReopening) {
    action = ACTIVITY_ACTIONS.INCIDENT_REOPENED;
    const rawSummary = reason
      ? `Reopened incident to ${STATUS_LABELS[nextStatus]}: ${reason}`
      : `Reopened incident from ${STATUS_LABELS[currentStatus]} to ${STATUS_LABELS[nextStatus]}`;
    summary = rawSummary.length > 500 ? `${rawSummary.slice(0, 497)}...` : rawSummary;
  }

  await recordActivity({
    incidentId: incident._id,
    userId: actor._id,
    action,
    previousValue: currentStatus,
    updatedValue: nextStatus,
    summary,
  });

  return resolveIncidentByIdentifier(incident._id.toString());
}

export async function assignIncident(identifier, assignedToId, actor) {
  const incident = await resolveIncidentByIdentifier(identifier, { populate: true });
  const previousAssigneeName = incident.assignedTo ? incident.assignedTo.name : null;
  const previousAssigneeId = incident.assignedTo ? incident.assignedTo._id.toString() : null;

  if (assignedToId === null) {
    if (previousAssigneeId === null) {
      return incident;
    }
    incident.assignedTo = null;
    await incident.save();

    await recordActivity({
      incidentId: incident._id,
      userId: actor._id,
      action: ACTIVITY_ACTIONS.INCIDENT_UNASSIGNED,
      previousValue: previousAssigneeName,
      updatedValue: null,
      summary: `Unassigned ${previousAssigneeName} from incident`,
    });

    return resolveIncidentByIdentifier(incident._id.toString());
  }

  const targetUser = await User.findById(assignedToId).select(`${USER_PUBLIC_FIELDS} isActive`);
  if (!targetUser || !targetUser.isActive) {
    throw badRequest('Target engineer does not exist or is inactive', 'INVALID_ASSIGNEE');
  }

  if (previousAssigneeId === targetUser._id.toString()) {
    return incident;
  }

  incident.assignedTo = targetUser._id;
  await incident.save();

  await recordActivity({
    incidentId: incident._id,
    userId: actor._id,
    action: ACTIVITY_ACTIONS.INCIDENT_ASSIGNED,
    previousValue: previousAssigneeName,
    updatedValue: targetUser.name,
    summary: previousAssigneeName
      ? `Reassigned incident from ${previousAssigneeName} to ${targetUser.name}`
      : `Assigned incident to ${targetUser.name}`,
  });

  return resolveIncidentByIdentifier(incident._id.toString());
}

export async function deleteIncident(identifier) {
  const incident = await resolveIncidentByIdentifier(identifier, { populate: false });
  await Promise.all([
    ActivityLog.deleteMany({ incident: incident._id }),
    Comment.deleteMany({ incident: incident._id }),
    Incident.deleteOne({ _id: incident._id }),
  ]);
  return { incidentId: incident.incidentId, deleted: true };
}

export async function listComments(identifier) {
  const incident = await resolveIncidentByIdentifier(identifier, { populate: false });
  return Comment.find({ incident: incident._id })
    .sort({ createdAt: 1 })
    .populate('author', USER_PUBLIC_FIELDS)
    .lean();
}

export async function addComment(identifier, content, actor) {
  const incident = await resolveIncidentByIdentifier(identifier, { populate: false });

  const comment = await Comment.create({
    incident: incident._id,
    author: actor._id,
    content,
  });

  await recordActivity({
    incidentId: incident._id,
    userId: actor._id,
    action: ACTIVITY_ACTIONS.COMMENT_ADDED,
    previousValue: null,
    updatedValue: content.length > 80 ? `${content.slice(0, 77)}...` : content,
    summary: `${actor.name} added a comment`,
  });

  return Comment.findById(comment._id).populate('author', USER_PUBLIC_FIELDS).lean();
}
