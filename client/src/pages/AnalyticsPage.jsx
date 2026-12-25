import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, Layers, TrendingUp } from 'lucide-react';
import { analyticsService } from '../services/analyticsService';
import { CATEGORY_LABELS } from '../utils/constants';
import { extractApiError, formatDurationHours } from '../utils/format';
import { EmptyState, ErrorBanner, PageHeader, Skeleton } from '../components/common/Feedback';
import { StatCard } from '../components/dashboard/StatCard';
import {
  EngineerWorkloadChart,
  IncidentTrendsChart,
  ServiceBreakdownChart,
  SeverityDistributionChart,
  StatusDistributionChart,
} from '../components/charts/IncidentCharts';

const RANGE_OPTIONS = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: 'all', label: 'All time' },
];

export function AnalyticsPage() {
  const [range, setRange] = useState('30');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [severity, setSeverity] = useState({ total: 0, items: [] });
  const [status, setStatus] = useState({ total: 0, items: [] });
  const [trends, setTrends] = useState({ points: [] });
  const [resolution, setResolution] = useState({
    averageResolutionHours: null,
    resolvedCount: 0,
    byService: [],
    byCategory: [],
  });
  const [workload, setWorkload] = useState([]);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const rangeParams = range === 'all' ? {} : { days: Number(range) };
      const trendParams = { days: range === 'all' ? 90 : Number(range) };

      const [sevRes, statRes, trendRes, resRes, workRes] = await Promise.all([
        analyticsService.getSeverity(rangeParams),
        analyticsService.getStatus(rangeParams),
        analyticsService.getTrends(trendParams),
        analyticsService.getResolution(rangeParams),
        analyticsService.getWorkload(rangeParams),
      ]);

      setSeverity(sevRes);
      setStatus(statRes);
      setTrends(trendRes);
      setResolution(resRes);
      setWorkload(workRes || []);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load analytics data'));
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const resolvedTotal =
    status.items
      .filter((i) => i.status === 'resolved' || i.status === 'closed')
      .reduce((acc, i) => acc + i.count, 0) || 0;
  const resolutionRate =
    severity.total > 0 ? Math.round((resolvedTotal / severity.total) * 1000) / 10 : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        subtitle="Aggregated incident distribution, resolution performance, and team workload."
        actions={
          <div className="flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setRange(opt.value)}
                className={`rounded px-2.5 py-1 text-xs font-medium transition ${
                  range === opt.value
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={loadAnalytics} /> : null}

      {loading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-[104px] w-full rounded-lg" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label="Incidents in Range"
            value={severity.total}
            hint={RANGE_OPTIONS.find((r) => r.value === range)?.label}
            icon={Layers}
          />
          <StatCard
            label="Resolution Rate"
            value={`${resolutionRate}%`}
            hint={`${resolvedTotal} resolved or closed`}
            icon={CheckCircle2}
            accentClass="text-emerald-500"
          />
          <StatCard
            label="Avg Resolution Time"
            value={formatDurationHours(resolution.averageResolutionHours)}
            hint={
              resolution.resolvedCount > 0
                ? `Across ${resolution.resolvedCount} incidents`
                : 'No resolved timestamps'
            }
            icon={Clock}
            accentClass="text-blue-500"
          />
          <StatCard
            label="Fastest / Slowest"
            value={
              resolution.resolvedCount > 0
                ? `${formatDurationHours(resolution.minResolutionHours)} / ${formatDurationHours(resolution.maxResolutionHours)}`
                : 'N/A'
            }
            hint="Min / max resolution window"
            icon={TrendingUp}
            accentClass="text-indigo-500"
          />
        </div>
      )}

      {/* Trends */}
      <div className="surface-card rounded-lg p-5">
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Incident & Resolution Trends
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Daily incidents reported vs resolved{range === 'all' ? ' (last 90 days view)' : ''}
          </p>
        </div>
        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <IncidentTrendsChart points={trends.points} />
        )}
      </div>

      {/* Distributions */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface-card rounded-lg p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Severity Distribution
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Count grouped by incident severity
            </p>
          </div>
          {loading ? (
            <Skeleton className="h-60 w-full" />
          ) : (
            <SeverityDistributionChart items={severity.items} />
          )}
        </div>

        <div className="surface-card rounded-lg p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Status Distribution
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">Current lifecycle states</p>
          </div>
          {loading ? (
            <Skeleton className="h-60 w-full" />
          ) : (
            <StatusDistributionChart items={status.items} />
          )}
        </div>
      </div>

      {/* Service & Engineer workload */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface-card rounded-lg p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Incidents by Affected Service
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Top 10 services by incident volume
            </p>
          </div>
          {loading ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <ServiceBreakdownChart items={resolution.byService} />
          )}
        </div>

        <div className="surface-card rounded-lg p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Engineer Workload</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Active vs resolved assigned incidents
            </p>
          </div>
          {loading ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <EngineerWorkloadChart items={workload} />
          )}
        </div>
      </div>

      {/* Category breakdown table */}
      <div className="surface-card rounded-lg p-5">
        <h2 className="mb-4 text-sm font-semibold text-[var(--text-primary)]">
          Incidents by Category
        </h2>
        {loading ? (
          <Skeleton className="h-32 w-full" />
        ) : resolution.byCategory?.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {resolution.byCategory.map((item) => {
              const pct = severity.total > 0 ? Math.round((item.count / severity.total) * 100) : 0;
              return (
                <div
                  key={item.category}
                  className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--text-primary)]">
                      {CATEGORY_LABELS[item.category] || item.category}
                    </span>
                    <span className="tabular-nums font-mono text-[var(--text-secondary)]">
                      {item.count}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent)]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState
            title="No category metrics"
            description="Category distribution will appear when incidents are logged in this timeframe."
          />
        )}
      </div>
    </div>
  );
}
