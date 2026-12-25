import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-canvas)] px-6 text-center">
      <div className="surface-card max-w-md rounded-lg p-8">
        <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-md bg-[var(--accent-soft)] text-[var(--accent)]">
          <Compass className="h-5 w-5" />
        </div>
        <p className="font-mono text-xs font-semibold text-[var(--accent)]">404</p>
        <h1 className="mt-1 text-xl font-semibold text-[var(--text-primary)]">Page not found</h1>
        <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
          The route you requested does not exist or may have moved.
        </p>
        <div className="mt-6 flex justify-center gap-2.5">
          <Link to="/" className="btn-primary text-xs">
            <ArrowLeft className="h-3.5 w-3.5" />
            Overview
          </Link>
          <Link to="/incidents" className="btn-secondary text-xs">
            Incidents
          </Link>
        </div>
      </div>
    </div>
  );
}
