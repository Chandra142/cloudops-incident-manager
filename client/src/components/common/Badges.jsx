import { SEVERITY_LABELS, STATUS_LABELS } from '../../utils/constants';

const SEVERITY_STYLES = {
  critical: 'bg-red-500/12 text-red-700 border-red-500/30 dark:text-red-400 dark:border-red-500/30',
  high: 'bg-orange-500/12 text-orange-700 border-orange-500/30 dark:text-orange-400 dark:border-orange-500/30',
  medium:
    'bg-amber-500/12 text-amber-700 border-amber-500/30 dark:text-amber-300 dark:border-amber-500/30',
  low: 'bg-blue-500/12 text-blue-700 border-blue-500/30 dark:text-blue-400 dark:border-blue-500/30',
};

const SEVERITY_DOTS = {
  critical: 'bg-red-500',
  high: 'bg-orange-500',
  medium: 'bg-amber-500',
  low: 'bg-blue-500',
};

const STATUS_STYLES = {
  open: 'bg-slate-500/12 text-slate-700 border-slate-500/30 dark:text-slate-300',
  investigating: 'bg-amber-500/12 text-amber-700 border-amber-500/30 dark:text-amber-300',
  in_progress: 'bg-indigo-500/12 text-indigo-700 border-indigo-500/30 dark:text-indigo-300',
  resolved: 'bg-emerald-500/12 text-emerald-700 border-emerald-500/30 dark:text-emerald-300',
  closed: 'bg-zinc-500/12 text-zinc-600 border-zinc-500/25 dark:text-zinc-400',
};

export function SeverityBadge({ severity }) {
  const style = SEVERITY_STYLES[severity] || SEVERITY_STYLES.low;
  const dot = SEVERITY_DOTS[severity] || SEVERITY_DOTS.low;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${style}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden="true" />
      {SEVERITY_LABELS[severity] || severity}
    </span>
  );
}

export function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.open;

  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${style}`}
    >
      {STATUS_LABELS[status] || status}
    </span>
  );
}

export function RoleBadge({ role }) {
  const isAdmin = role === 'admin';
  return (
    <span
      className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wide ${
        isAdmin
          ? 'border-indigo-500/30 bg-indigo-500/12 text-indigo-700 dark:text-indigo-300'
          : 'border-slate-500/25 bg-slate-500/10 text-slate-600 dark:text-slate-300'
      }`}
    >
      {role}
    </span>
  );
}
