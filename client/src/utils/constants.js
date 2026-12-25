export const SEVERITY_OPTIONS = [
  {
    value: 'critical',
    label: 'Critical',
    description: 'Complete outage or severe customer impact',
  },
  { value: 'high', label: 'High', description: 'Major degradation affecting core workflows' },
  { value: 'medium', label: 'Medium', description: 'Partial disruption with workaround available' },
  { value: 'low', label: 'Low', description: 'Minor issue or non-urgent operational risk' },
];

export const STATUS_OPTIONS = [
  { value: 'open', label: 'Open' },
  { value: 'investigating', label: 'Investigating' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

export const CATEGORY_OPTIONS = [
  { value: 'server_downtime', label: 'Server Downtime' },
  { value: 'api_failure', label: 'API Failure' },
  { value: 'database_outage', label: 'Database Outage' },
  { value: 'deployment_failure', label: 'Deployment Failure' },
  { value: 'network_issue', label: 'Network Issue' },
  { value: 'performance', label: 'Performance' },
  { value: 'security', label: 'Security' },
  { value: 'storage', label: 'Storage' },
];

export const SEVERITY_LABELS = Object.fromEntries(SEVERITY_OPTIONS.map((o) => [o.value, o.label]));
export const STATUS_LABELS = Object.fromEntries(STATUS_OPTIONS.map((o) => [o.value, o.label]));
export const CATEGORY_LABELS = Object.fromEntries(CATEGORY_OPTIONS.map((o) => [o.value, o.label]));

export const SEVERITY_COLORS = {
  critical: '#ef4444',
  high: '#f97316',
  medium: '#eab308',
  low: '#3b82f6',
};

export const STATUS_COLORS = {
  open: '#64748b',
  investigating: '#f59e0b',
  in_progress: '#5b7cfa',
  resolved: '#10b981',
  closed: '#71717a',
};

export const ALLOWED_STATUS_TRANSITIONS = {
  open: ['investigating', 'in_progress', 'resolved'],
  investigating: ['in_progress', 'open', 'resolved'],
  in_progress: ['investigating', 'resolved'],
  resolved: ['closed', 'investigating', 'open'],
  closed: ['open', 'investigating'],
};

export function canEditIncident(user, incident) {
  if (!user || !incident) {
    return false;
  }
  if (user.role === 'admin') {
    return true;
  }
  const reporterId = incident.reportedBy?._id || incident.reportedBy;
  const assigneeId = incident.assignedTo?._id || incident.assignedTo;
  return reporterId === user._id || (Boolean(assigneeId) && assigneeId === user._id);
}
