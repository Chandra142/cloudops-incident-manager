import { useCallback, useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { incidentService } from '../services/incidentService';
import { userService } from '../services/userService';
import { extractApiError, formatShortDate } from '../utils/format';
import { Avatar } from '../components/common/Avatar';
import { RoleBadge } from '../components/common/Badges';
import { EmptyState, ErrorBanner, PageHeader, Skeleton } from '../components/common/Feedback';
import { Modal } from '../components/common/Modal';

export function TeamPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [assignModalUser, setAssignModalUser] = useState(null);
  const [assignableIncidents, setAssignableIncidents] = useState([]);
  const [selectedIncidentId, setSelectedIncidentId] = useState('');
  const [loadingIncidents, setLoadingIncidents] = useState(false);
  const [assignSaving, setAssignSaving] = useState(false);

  const loadTeam = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await userService.list();
      setMembers(data || []);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load team directory'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTeam();
  }, [loadTeam]);

  const openAssignModal = async (member) => {
    setAssignModalUser(member);
    setSelectedIncidentId('');
    setLoadingIncidents(true);
    try {
      const [openRes, invRes, progRes] = await Promise.all([
        incidentService.list({ status: 'open', limit: 50 }),
        incidentService.list({ status: 'investigating', limit: 50 }),
        incidentService.list({ status: 'in_progress', limit: 50 }),
      ]);
      const combined = [
        ...(openRes.items || []),
        ...(invRes.items || []),
        ...(progRes.items || []),
      ];
      const eligible = combined.filter(
        (inc) => !inc.assignedTo || inc.assignedTo._id !== member._id
      );
      setAssignableIncidents(eligible);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to fetch active incidents'));
    } finally {
      setLoadingIncidents(false);
    }
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!selectedIncidentId || !assignModalUser) return;
    setAssignSaving(true);
    try {
      await incidentService.assign(selectedIncidentId, assignModalUser._id);
      toast.success(`Assigned ${selectedIncidentId} to ${assignModalUser.name}`);
      setAssignModalUser(null);
      loadTeam();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to assign incident'));
    } finally {
      setAssignSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Team"
        subtitle="Registered engineers and administrators with live incident workload counts."
      />

      {error ? <ErrorBanner message={error} onRetry={loadTeam} /> : null}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Skeleton key={idx} className="h-44 w-full rounded-lg" />
          ))}
        </div>
      ) : members.length === 0 ? (
        <EmptyState
          title="No team members found"
          description="Registered users will appear here automatically."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {members.map((member) => (
            <div
              key={member._id}
              className="surface-card flex flex-col justify-between rounded-lg p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={member.name} size="md" />
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {member.name}
                      </h3>
                      <p className="truncate text-xs text-[var(--text-secondary)]">
                        {member.email}
                      </p>
                    </div>
                  </div>
                  <RoleBadge role={member.role} />
                </div>

                <div className="mt-3 text-xs text-[var(--text-secondary)]">
                  <span>{member.title || 'Cloud Engineer'}</span>
                  <span className="mx-1.5 text-[var(--text-muted)]">·</span>
                  <span>{member.department || 'Infrastructure'}</span>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-3 text-center">
                  <div>
                    <div className="tabular-nums text-base font-semibold text-[var(--text-primary)]">
                      {member.stats?.assignedCount ?? 0}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">Assigned</div>
                  </div>
                  <div>
                    <div className="tabular-nums text-base font-semibold text-indigo-500">
                      {member.stats?.activeCount ?? 0}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">Active</div>
                  </div>
                  <div>
                    <div className="tabular-nums text-base font-semibold text-emerald-500">
                      {member.stats?.resolvedCount ?? 0}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">Resolved</div>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                <span className="text-[11px] text-[var(--text-muted)]">
                  Joined {formatShortDate(member.createdAt)}
                </span>
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => openAssignModal(member)}
                    className="btn-secondary px-2.5 py-1 text-xs"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Assign
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Assign Incident Modal (Admin only) */}
      <Modal
        open={Boolean(assignModalUser)}
        onClose={() => setAssignModalUser(null)}
        title={`Assign incident to ${assignModalUser?.name || ''}`}
        description="Select an active incident to assign or reassign to this engineer."
      >
        <form onSubmit={handleAssignSubmit} className="space-y-4">
          {loadingIncidents ? (
            <Skeleton className="h-10 w-full" />
          ) : assignableIncidents.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              No active unassigned or reassignable incidents are available right now.
            </p>
          ) : (
            <div>
              <label
                htmlFor="incidentSelect"
                className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
              >
                Select Active Incident
              </label>
              <select
                id="incidentSelect"
                value={selectedIncidentId}
                onChange={(e) => setSelectedIncidentId(e.target.value)}
                className="input-base text-xs"
                required
              >
                <option value="">Choose an incident...</option>
                {assignableIncidents.map((inc) => (
                  <option key={inc._id} value={inc.incidentId}>
                    {inc.incidentId} — {inc.title} ({inc.severity})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAssignModalUser(null)}
              className="btn-secondary text-xs"
              disabled={assignSaving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary text-xs"
              disabled={assignSaving || !selectedIncidentId || loadingIncidents}
            >
              {assignSaving ? 'Assigning...' : 'Assign Incident'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
