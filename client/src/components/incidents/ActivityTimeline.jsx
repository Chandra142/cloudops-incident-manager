import {
  AlertCircle,
  Archive,
  CheckCircle2,
  GitBranch,
  MessageSquare,
  RotateCcw,
  ShieldAlert,
  UserCheck,
  UserMinus,
  Wrench,
} from 'lucide-react';
import { formatDateTime } from '../../utils/format';
import { EmptyState } from '../common/Feedback';

const ACTION_ICONS = {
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

function renderValueBadge(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'object') return null;
  return (
    <span className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-primary)]">
      {String(value)}
    </span>
  );
}

export function ActivityTimeline({ logs = [] }) {
  if (!logs.length) {
    return (
      <EmptyState
        title="No history available"
        description="System events for this incident will be logged automatically."
      />
    );
  }

  return (
    <ol className="relative space-y-4 border-l border-[var(--border-subtle)] pl-5">
      {logs.map((entry) => {
        const meta = ACTION_ICONS[entry.action] || ACTION_ICONS.incident_updated;
        const Icon = meta.icon;
        const showDiff =
          entry.previousValue !== null &&
          entry.previousValue !== undefined &&
          typeof entry.previousValue !== 'object' &&
          entry.updatedValue !== null &&
          entry.updatedValue !== undefined &&
          typeof entry.updatedValue !== 'object';

        return (
          <li key={entry._id} className="relative">
            <span
              className={`absolute -left-[29px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] ${meta.color}`}
            >
              <Icon className="h-3 w-3" />
            </span>
            <div className="space-y-1">
              <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                <span className="font-medium">{entry.user?.name || 'System'}</span>{' '}
                <span className="text-[var(--text-secondary)]">{entry.summary}</span>
              </p>
              {showDiff ? (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                  {renderValueBadge(entry.previousValue)}
                  <span>→</span>
                  {renderValueBadge(entry.updatedValue)}
                </div>
              ) : null}
              <p className="tabular-nums text-[11px] text-[var(--text-muted)]">
                {formatDateTime(entry.createdAt)}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
