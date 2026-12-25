import { Outlet } from 'react-router-dom';
import { Moon, ShieldCheck, Sun } from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';
import { useTheme } from '../hooks/useTheme';

export function AuthLayout() {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Left context panel on large viewports */}
      <div className="hidden w-[44%] flex-col justify-between border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-10 lg:flex">
        <BrandLogo />
        <div className="max-w-md space-y-5">
          <h1 className="text-2xl font-semibold leading-snug tracking-tight text-[var(--text-primary)]">
            Structured incident response for cloud infrastructure teams.
          </h1>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Track outages from initial alert through investigation, assignment, resolution, and
            post-incident audit — with role-based permissions and database-driven metrics.
          </p>
          <div className="space-y-2.5 pt-2 text-xs text-[var(--text-secondary)]">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-[var(--accent)]" />
              <span>Enforced incident lifecycle transitions and immutable activity logs</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-[var(--accent)]" />
              <span>HttpOnly JWT sessions with CSRF protection and RBAC enforcement</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-[var(--accent)]" />
              <span>Real MongoDB aggregations for MTTR, workload, and trend analytics</span>
            </div>
          </div>
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          CloudOps — Frigga Cloud Labs Technical Assessment
        </p>
      </div>

      {/* Right form panel */}
      <div className="relative flex flex-1 flex-col items-center justify-center px-5 py-10">
        <button
          type="button"
          onClick={toggleTheme}
          className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <div className="mb-8 lg:hidden">
          <BrandLogo />
        </div>

        <div className="w-full max-w-sm">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
