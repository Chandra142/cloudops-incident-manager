import {
  AlertCircle,
  CheckCircle2,
  GitBranch,
  MessageSquare,
  RotateCcw,
  ShieldAlert,
  UserCheck,
  UserMinus,
  Wrench,
  Archive,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatRelativeTime } from '../../utils/format';
import { EmptyState } from '../common/Feedback';

const ACTION_META = {
  incident_created: { icon: AlertCircle, color: 'text-blue-500' },
  status_changed: { icon: GitBranch, color: 'text-indigo-500' },
  severity_changed: { icon: ShieldAlert, color: 'text-orange-500' },
  incident_assigned: { icon: UserCheck, color: 'text-emerald-500' },
  incident_unassigned: { icon: UserMinus, color: 'text-slate-400' },
  incident_updated: { icon: Wrench, color: 'text-slate-400' },
  comment_added: { icon: MessageSquare, color: 'text-sky-500' },
  incident_resolved: { icon: CheckCircle2, color: 'text-emerald-500' },
  incident_reopened: { icon: RotateCcw, color: 'text-amber-500' },
  incident_closed: { icon: Archive, color: 'text-zinc-400' },
};

export function ActivityFeed({ items = [], showIncidentLink = true }) {
  if (!items.length) {
    return (
      <EmptyState
        title="No activity recorded yet"
        description="System-generated events appear automatically as incidents are created, updated, assigned, and resolved."
      />
    );
  }

  return (
    <ul className="divide-y divide-[var(--border-subtle)]">
      {items.map((item) => {
        const meta = ACTION_META[item.action] || ACTION_META.incident_updated;
        const Icon = meta.icon;
        return (
          <li key={item._id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
            <span
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--bg-elevated)] ${meta.color}`}
            >
              <Icon className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                <span className="font-medium">{item.user?.name || 'System'}</span>{' '}
                <span className="text-[var(--text-secondary)]">{item.summary}</span>
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                {showIncidentLink && item.incident?.incidentId ? (
                  <Link
                    to={`/incidents/${item.incident.incidentId}`}
                    className="font-mono font-medium text-[var(--accent)] hover:underline"
                  >
                    {item.incident.incidentId}
                  </Link>
                ) : null}
                <span className="tabular-nums">{formatRelativeTime(item.createdAt)}</span>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
