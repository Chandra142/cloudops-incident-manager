import { Server } from 'lucide-react';

export function BrandLogo({ compact = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--accent)] text-white">
        <Server className="h-4 w-4" strokeWidth={2} />
      </span>
      {!compact ? (
        <div className="leading-none">
          <div className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
            CloudOps
          </div>
          <div className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Incident Manager
          </div>
        </div>
      ) : null}
    </div>
  );
}
