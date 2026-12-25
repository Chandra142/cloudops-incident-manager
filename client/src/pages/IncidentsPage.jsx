import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus, RotateCcw, Search } from 'lucide-react';
import { incidentService } from '../services/incidentService';
import { userService } from '../services/userService';
import {
  CATEGORY_LABELS,
  CATEGORY_OPTIONS,
  SEVERITY_OPTIONS,
  STATUS_OPTIONS,
} from '../utils/constants';
import { extractApiError, formatRelativeTime } from '../utils/format';
import { SeverityBadge, StatusBadge } from '../components/common/Badges';
import { Avatar } from '../components/common/Avatar';
import { EmptyState, ErrorBanner, PageHeader, Skeleton } from '../components/common/Feedback';

export function IncidentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [incidents, setIncidents] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [engineers, setEngineers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const page = Number(searchParams.get('page')) || 1;
  const search = searchParams.get('search') || '';
  const severity = searchParams.get('severity') || '';
  const status = searchParams.get('status') || '';
  const category = searchParams.get('category') || '';
  const assignedTo = searchParams.get('assignedTo') || '';
  const startDate = searchParams.get('startDate') || '';
  const endDate = searchParams.get('endDate') || '';
  const sortBy = searchParams.get('sortBy') || 'createdAt';
  const sortOrder = searchParams.get('sortOrder') || 'desc';

  const [searchInput, setSearchInput] = useState(search);

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  useEffect(() => {
    userService
      .list()
      .then((data) => setEngineers(data || []))
      .catch(() => setEngineers([]));
  }, []);

  const fetchIncidents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await incidentService.list({
        page,
        limit: 10,
        search,
        severity,
        status,
        category,
        assignedTo,
        startDate,
        endDate,
        sortBy,
        sortOrder,
      });
      setIncidents(result.items || []);
      setMeta(result.meta || { page: 1, limit: 10, total: 0, totalPages: 1 });
    } catch (err) {
      setError(extractApiError(err, 'Failed to load incidents'));
    } finally {
      setLoading(false);
    }
  }, [page, search, severity, status, category, assignedTo, startDate, endDate, sortBy, sortOrder]);

  useEffect(() => {
    fetchIncidents();
  }, [fetchIncidents]);

  const updateFilter = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    if (key !== 'page') {
      next.set('page', '1');
    }
    setSearchParams(next);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    updateFilter('search', searchInput.trim());
  };

  const clearFilters = () => {
    setSearchInput('');
    setSearchParams({});
  };

  const hasFilters = Boolean(
    search || severity || status || category || assignedTo || startDate || endDate
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Incidents"
        subtitle={`${meta.total} incident${meta.total === 1 ? '' : 's'} matching current filters`}
        actions={
          <Link to="/incidents/new" className="btn-primary text-xs">
            <Plus className="h-4 w-4" />
            Create Incident
          </Link>
        }
      />

      {/* Filters toolbar */}
      <div className="surface-card space-y-3 rounded-lg p-4">
        <div className="flex flex-col gap-3 lg:flex-row">
          <form onSubmit={handleSearchSubmit} className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search title, service, or incident ID (e.g. INC-0001)..."
              className="input-base pl-8 pr-20 text-xs"
              aria-label="Filter incidents by search term"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--border-subtle)]"
            >
              Search
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={`${sortBy}:${sortOrder}`}
              onChange={(e) => {
                const [nextSort, nextOrder] = e.target.value.split(':');
                const next = new URLSearchParams(searchParams);
                next.set('sortBy', nextSort);
                next.set('sortOrder', nextOrder);
                next.set('page', '1');
                setSearchParams(next);
              }}
              className="input-base w-auto text-xs"
              aria-label="Sort incidents"
            >
              <option value="createdAt:desc">Newest first</option>
              <option value="createdAt:asc">Oldest first</option>
              <option value="updatedAt:desc">Recently updated</option>
              <option value="severity:desc">Highest severity</option>
              <option value="severity:asc">Lowest severity</option>
              <option value="incidentId:asc">Incident ID (A–Z)</option>
            </select>

            {hasFilters ? (
              <button type="button" onClick={clearFilters} className="btn-secondary text-xs">
                <RotateCcw className="h-3.5 w-3.5" />
                Clear filters
              </button>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <select
            value={severity}
            onChange={(e) => updateFilter('severity', e.target.value)}
            className="input-base text-xs"
            aria-label="Filter by severity"
          >
            <option value="">All severities</option>
            {SEVERITY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => updateFilter('status', e.target.value)}
            className="input-base text-xs"
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>

          <select
            value={category}
            onChange={(e) => updateFilter('category', e.target.value)}
            className="input-base text-xs"
            aria-label="Filter by category"
          >
            <option value="">All categories</option>
            {CATEGORY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>

          <select
            value={assignedTo}
            onChange={(e) => updateFilter('assignedTo', e.target.value)}
            className="input-base text-xs"
            aria-label="Filter by assignee"
          >
            <option value="">All assignees</option>
            <option value="unassigned">Unassigned</option>
            {engineers.map((eng) => (
              <option key={eng._id} value={eng._id}>
                {eng.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={startDate}
              onChange={(e) => updateFilter('startDate', e.target.value)}
              className="input-base min-w-0 flex-1 text-xs"
              aria-label="Start date"
              title="From date"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => updateFilter('endDate', e.target.value)}
              className="input-base min-w-0 flex-1 text-xs"
              aria-label="End date"
              title="To date"
            />
          </div>
        </div>
      </div>

      {error ? <ErrorBanner message={error} onRetry={fetchIncidents} /> : null}

      {/* Table */}
      <div className="surface-card overflow-hidden rounded-lg">
        {loading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Skeleton key={idx} className="h-12 w-full" />
            ))}
          </div>
        ) : incidents.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title={hasFilters ? 'No incidents match your filters' : 'No incidents yet'}
              description={
                hasFilters
                  ? 'Try clearing or loosening your search criteria to see more results.'
                  : 'Create the first incident to start tracking infrastructure events.'
              }
              action={
                hasFilters ? (
                  <button type="button" onClick={clearFilters} className="btn-secondary text-xs">
                    Clear filters
                  </button>
                ) : (
                  <Link to="/incidents/new" className="btn-primary text-xs">
                    Create Incident
                  </Link>
                )
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Title & Service</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Assignee</th>
                  <th className="px-4 py-3 text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {incidents.map((inc) => (
                  <tr key={inc._id} className="transition hover:bg-[var(--bg-elevated)]/50">
                    <td className="px-4 py-3 font-mono font-medium text-[var(--accent)]">
                      <Link to={`/incidents/${inc.incidentId}`} className="hover:underline">
                        {inc.incidentId}
                      </Link>
                    </td>
                    <td className="max-w-[300px] px-4 py-3">
                      <Link
                        to={`/incidents/${inc.incidentId}`}
                        className="block truncate font-medium text-[var(--text-primary)] hover:text-[var(--accent)]"
                      >
                        {inc.title}
                      </Link>
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">
                        {inc.affectedService}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <SeverityBadge severity={inc.severity} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={inc.status} />
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      {CATEGORY_LABELS[inc.category] || inc.category}
                    </td>
                    <td className="px-4 py-3">
                      {inc.assignedTo ? (
                        <div className="flex items-center gap-2">
                          <Avatar name={inc.assignedTo.name} size="xs" />
                          <span className="truncate text-[var(--text-primary)]">
                            {inc.assignedTo.name}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[var(--text-muted)]">Unassigned</span>
                      )}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right text-[var(--text-muted)]">
                      {formatRelativeTime(inc.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination footer */}
        {!loading && meta.total > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] px-4 py-3 text-xs text-[var(--text-secondary)]">
            <span className="tabular-nums">
              Page <strong className="text-[var(--text-primary)]">{meta.page}</strong> of{' '}
              <strong className="text-[var(--text-primary)]">{meta.totalPages}</strong> (
              {meta.total} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => updateFilter('page', String(page - 1))}
                disabled={!meta.hasPrevPage}
                className="btn-secondary px-2.5 py-1.5 text-xs"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Previous
              </button>
              <button
                type="button"
                onClick={() => updateFilter('page', String(page + 1))}
                disabled={!meta.hasNextPage}
                className="btn-secondary px-2.5 py-1.5 text-xs"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
