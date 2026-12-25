export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  accentClass = 'text-[var(--text-muted)]',
}) {
  return (
    <div className="surface-card rounded-lg p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--text-secondary)]">{label}</span>
        {Icon ? <Icon className={`h-4 w-4 shrink-0 ${accentClass}`} aria-hidden="true" /> : null}
      </div>
      <div className="tabular-nums mt-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
        {value}
      </div>
      {hint ? <p className="mt-1 text-xs text-[var(--text-muted)]">{hint}</p> : null}
    </div>
  );
}
