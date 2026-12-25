export const ROLES = Object.freeze({
  ADMIN: 'admin',
  ENGINEER: 'engineer',
});

export const ROLE_VALUES = Object.values(ROLES);

export const SEVERITIES = Object.freeze({
  CRITICAL: 'critical',
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low',
});

export const SEVERITY_VALUES = Object.values(SEVERITIES);

export const STATUSES = Object.freeze({
  OPEN: 'open',
  INVESTIGATING: 'investigating',
  IN_PROGRESS: 'in_progress',
  RESOLVED: 'resolved',
  CLOSED: 'closed',
});

export const STATUS_VALUES = Object.values(STATUSES);

export const ACTIVE_STATUSES = [STATUSES.OPEN, STATUSES.INVESTIGATING, STATUSES.IN_PROGRESS];

export const CATEGORIES = Object.freeze({
  SERVER_DOWNTIME: 'server_downtime',
  API_FAILURE: 'api_failure',
  DATABASE_OUTAGE: 'database_outage',
  DEPLOYMENT_FAILURE: 'deployment_failure',
  NETWORK_ISSUE: 'network_issue',
  PERFORMANCE: 'performance',
  SECURITY: 'security',
  STORAGE: 'storage',
});

export const CATEGORY_VALUES = Object.values(CATEGORIES);

export const ACTIVITY_ACTIONS = Object.freeze({
  INCIDENT_CREATED: 'incident_created',
  STATUS_CHANGED: 'status_changed',
  SEVERITY_CHANGED: 'severity_changed',
  INCIDENT_ASSIGNED: 'incident_assigned',
  INCIDENT_UNASSIGNED: 'incident_unassigned',
  INCIDENT_UPDATED: 'incident_updated',
  COMMENT_ADDED: 'comment_added',
  INCIDENT_RESOLVED: 'incident_resolved',
  INCIDENT_REOPENED: 'incident_reopened',
  INCIDENT_CLOSED: 'incident_closed',
});

export const ACTIVITY_ACTION_VALUES = Object.values(ACTIVITY_ACTIONS);

/**
 * Valid incident lifecycle transitions.
 * Reopening occurs when moving from resolved/closed back to open or investigating.
 */
export const ALLOWED_STATUS_TRANSITIONS = Object.freeze({
  [STATUSES.OPEN]: [STATUSES.INVESTIGATING, STATUSES.IN_PROGRESS, STATUSES.RESOLVED],
  [STATUSES.INVESTIGATING]: [STATUSES.IN_PROGRESS, STATUSES.OPEN, STATUSES.RESOLVED],
  [STATUSES.IN_PROGRESS]: [STATUSES.INVESTIGATING, STATUSES.RESOLVED],
  [STATUSES.RESOLVED]: [STATUSES.CLOSED, STATUSES.INVESTIGATING, STATUSES.OPEN],
  [STATUSES.CLOSED]: [STATUSES.OPEN, STATUSES.INVESTIGATING],
});

export const STATUS_LABELS = Object.freeze({
  [STATUSES.OPEN]: 'Open',
  [STATUSES.INVESTIGATING]: 'Investigating',
  [STATUSES.IN_PROGRESS]: 'In Progress',
  [STATUSES.RESOLVED]: 'Resolved',
  [STATUSES.CLOSED]: 'Closed',
});

export const SEVERITY_LABELS = Object.freeze({
  [SEVERITIES.CRITICAL]: 'Critical',
  [SEVERITIES.HIGH]: 'High',
  [SEVERITIES.MEDIUM]: 'Medium',
  [SEVERITIES.LOW]: 'Low',
});

export const CATEGORY_LABELS = Object.freeze({
  [CATEGORIES.SERVER_DOWNTIME]: 'Server Downtime',
  [CATEGORIES.API_FAILURE]: 'API Failure',
  [CATEGORIES.DATABASE_OUTAGE]: 'Database Outage',
  [CATEGORIES.DEPLOYMENT_FAILURE]: 'Deployment Failure',
  [CATEGORIES.NETWORK_ISSUE]: 'Network Issue',
  [CATEGORIES.PERFORMANCE]: 'Performance',
  [CATEGORIES.SECURITY]: 'Security',
  [CATEGORIES.STORAGE]: 'Storage',
});

export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 50;
