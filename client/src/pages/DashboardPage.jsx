import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  Clock,
  Layers,
  Plus,
  UserX,
} from 'lucide-react';
import { analyticsService } from '../services/analyticsService';
import { extractApiError, formatDurationHours, formatRelativeTime } from '../utils/format';
import { SeverityBadge, StatusBadge } from '../components/common/Badges';
import { EmptyState, ErrorBanner, PageHeader, Skeleton } from '../components/common/Feedback';
import { StatCard } from '../components/dashboard/StatCard';
import { ActivityFeed } from '../components/dashboard/ActivityFeed';
import {
  IncidentTrendsChart,
  SeverityDistributionChart,
  StatusDistributionChart,
} from '../components/charts/IncidentCharts';

export function DashboardPage() {
  const [summary, setSummary] = useState(null);
  const [activity, setActivity] = useState([]);
  const [severityData, setSeverityData] = useState([]);
  const [statusData, setStatusData] = useState([]);
  const [trendsData, setTrendsData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sumRes, actRes, sevRes, statRes, trendRes] = await Promise.all([
        analyticsService.getDashboardSummary(),
        analyticsService.getDashboardActivity(8),
        analyticsService.getSeverity(),
        analyticsService.getStatus(),
        analyticsService.getTrends({ days: 30 }),
      ]);
      setSummary(sumRes);
      setActivity(actRes || []);
      setSeverityData(sevRes?.items || []);
      setStatusData(statRes?.items || []);
      setTrendsData(trendRes?.points || []);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load dashboard metrics'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        subtitle="Real-time operational summary computed from stored incident records."
        actions={
          <Link to="/incidents/new" className="btn-primary text-xs">
            <Plus className="h-4 w-4" />
            Create Incident
          </Link>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={loadDashboard} /> : null}

      {/* KPI cards */}
      {loading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Skeleton key={idx} className="h-[104px] w-full rounded-lg" />
          ))}
        </div>
      ) : summary ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
          <StatCard
            label="Total Incidents"
            value={summary.totalIncidents}
            hint="All recorded events"
            icon={Layers}
          />
          <StatCard
            label="Active Incidents"
            value={summary.activeIncidents}
            hint="Open, investigating, in progress"
            icon={Activity}
            accentClass="text-indigo-500"
          />
          <StatCard
            label="Critical Active"
            value={summary.criticalIncidents}
            hint="Highest priority unresolved"
            icon={AlertOctagon}
            accentClass="text-red-500"
          />
          <StatCard
            label="Resolved"
            value={summary.resolvedIncidents}
            hint={`${summary.resolutionRate}% resolution rate`}
            icon={CheckCircle2}
            accentClass="text-emerald-500"
          />
          <StatCard
            label="Unassigned"
            value={summary.unassignedIncidents}
            hint="Active without owner"
            icon={UserX}
            accentClass="text-amber-500"
          />
          <StatCard
            label="MTTR"
            value={formatDurationHours(summary.mttrHours)}
            hint={
              summary.resolvedCountWithTimestamp > 0
                ? `Avg across ${summary.resolvedCountWithTimestamp} resolved`
                : 'No resolved timestamps'
            }
            icon={Clock}
            accentClass="text-blue-500"
          />
        </div>
      ) : null}

      {/* Charts row 1 */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface-card rounded-lg p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Incidents by Severity
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Distribution across priority levels
              </p>
            </div>
          </div>
          {loading ? (
            <Skeleton className="h-60 w-full" />
          ) : (
            <SeverityDistributionChart items={severityData} />
          )}
        </div>

        <div className="surface-card rounded-lg p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Incidents by Status
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">Current lifecycle distribution</p>
            </div>
          </div>
          {loading ? (
            <Skeleton className="h-60 w-full" />
          ) : (
            <StatusDistributionChart items={statusData} />
          )}
        </div>
      </div>

      {/* Charts row 2: Trends & Resolution trends */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface-card rounded-lg p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Incident Trends (Last 30 Days)
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Daily reported vs resolved volume
            </p>
          </div>
          {loading ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <IncidentTrendsChart points={trendsData} mode="both" />
          )}
        </div>

        <div className="surface-card rounded-lg p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Resolution Trends (Last 30 Days)
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Daily incidents resolved with timestamp
            </p>
          </div>
          {loading ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <IncidentTrendsChart points={trendsData} mode="resolved" />
          )}
        </div>
      </div>

      {/* Recent Incidents & Recent Activity */}
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="surface-card rounded-lg p-5 xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Recent Incidents</h2>
            <Link
              to="/incidents"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 4 }).map((_, idx) => (
                <Skeleton key={idx} className="h-12 w-full" />
              ))}
            </div>
          ) : summary?.recentIncidents?.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
                    <th className="pb-2.5 pr-3">ID</th>
                    <th className="pb-2.5 pr-3">Incident</th>
                    <th className="pb-2.5 pr-3">Severity</th>
                    <th className="pb-2.5 pr-3">Status</th>
                    <th className="pb-2.5 text-right">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {summary.recentIncidents.map((inc) => (
                    <tr key={inc._id} className="hover:bg-[var(--bg-elevated)]/60">
                      <td className="py-2.5 pr-3 font-mono font-medium text-[var(--accent)]">
                        <Link to={`/incidents/${inc.incidentId}`} className="hover:underline">
                          {inc.incidentId}
                        </Link>
                      </td>
                      <td className="max-w-[260px] py-2.5 pr-3">
                        <Link
                          to={`/incidents/${inc.incidentId}`}
                          className="block truncate font-medium text-[var(--text-primary)] hover:underline"
                        >
                          {inc.title}
                        </Link>
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          {inc.affectedService}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <SeverityBadge severity={inc.severity} />
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge status={inc.status} />
                      </td>
                      <td className="tabular-nums py-2.5 text-right text-[var(--text-muted)]">
                        {formatRelativeTime(inc.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="No incidents recorded"
              description="Create your first infrastructure incident to begin tracking response metrics."
              action={
                <Link to="/incidents/new" className="btn-primary text-xs">
                  Create Incident
                </Link>
              }
            />
          )}
        </div>

        <div className="surface-card rounded-lg p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Recent Activity</h2>
            <p className="text-xs text-[var(--text-secondary)]">Latest immutable system events</p>
          </div>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, idx) => (
                <Skeleton key={idx} className="h-10 w-full" />
              ))}
            </div>
          ) : (
            <ActivityFeed items={activity} />
          )}
        </div>
      </div>
    </div>
  );
}
