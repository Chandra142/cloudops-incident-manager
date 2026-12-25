import { zodResolver } from '@hookform/resolvers/zod';
import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  MessageSquare,
  RotateCcw,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { incidentService } from '../services/incidentService';
import { userService } from '../services/userService';
import {
  ALLOWED_STATUS_TRANSITIONS,
  CATEGORY_LABELS,
  STATUS_LABELS,
  canEditIncident,
} from '../utils/constants';
import { extractApiError, formatDateTime } from '../utils/format';
import { commentFormSchema } from '../validators/schemas';
import { Avatar } from '../components/common/Avatar';
import { SeverityBadge, StatusBadge } from '../components/common/Badges';
import { EmptyState, ErrorBanner, Skeleton } from '../components/common/Feedback';
import { ConfirmDialog, Modal } from '../components/common/Modal';
import { ActivityTimeline } from '../components/incidents/ActivityTimeline';

export function IncidentDetailPage() {
  const { id } = useParams();
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [incident, setIncident] = useState(null);
  const [activity, setActivity] = useState([]);
  const [comments, setComments] = useState([]);
  const [engineers, setEngineers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [targetStatus, setTargetStatus] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const [statusError, setStatusError] = useState('');
  const [statusSaving, setStatusSaving] = useState(false);

  const [assignSaving, setAssignSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const {
    register: registerComment,
    handleSubmit: handleCommentSubmit,
    reset: resetComment,
    formState: { errors: commentErrors, isSubmitting: postingComment },
  } = useForm({
    resolver: zodResolver(commentFormSchema),
    defaultValues: { content: '' },
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [inc, act, comm] = await Promise.all([
        incidentService.getById(id),
        incidentService.getActivity(id),
        incidentService.getComments(id),
      ]);
      setIncident(inc);
      setActivity(act || []);
      setComments(comm || []);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load incident details'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!isAdmin) return;
    userService
      .list()
      .then((list) => setEngineers(list || []))
      .catch(() => setEngineers([]));
  }, [isAdmin]);

  const openStatusTransition = (nextStatus) => {
    setTargetStatus(nextStatus);
    setResolutionNotes(incident?.resolutionNotes || '');
    setReopenReason('');
    setStatusError('');
    setStatusModalOpen(true);
  };

  const handleConfirmStatus = async (e) => {
    e.preventDefault();
    setStatusError('');
    if (targetStatus === 'resolved' && resolutionNotes.trim().length < 10) {
      setStatusError('Resolution notes must be at least 10 characters when resolving.');
      return;
    }

    setStatusSaving(true);
    try {
      const payload = { status: targetStatus };
      if (targetStatus === 'resolved') {
        payload.resolutionNotes = resolutionNotes.trim();
      }
      if (
        (incident.status === 'resolved' || incident.status === 'closed') &&
        (targetStatus === 'open' || targetStatus === 'investigating') &&
        reopenReason.trim()
      ) {
        payload.reason = reopenReason.trim();
      }

      const updated = await incidentService.updateStatus(incident.incidentId, payload);
      setIncident(updated);
      const updatedActivity = await incidentService.getActivity(incident.incidentId);
      setActivity(updatedActivity || []);
      setStatusModalOpen(false);
      toast.success(`Status updated to ${STATUS_LABELS[targetStatus]}`);
    } catch (err) {
      setStatusError(extractApiError(err, 'Failed to update status'));
    } finally {
      setStatusSaving(false);
    }
  };

  const handleAssign = async (assignedTo) => {
    setAssignSaving(true);
    try {
      const updated = await incidentService.assign(incident.incidentId, assignedTo || null);
      setIncident(updated);
      const updatedActivity = await incidentService.getActivity(incident.incidentId);
      setActivity(updatedActivity || []);
      toast.success(assignedTo ? 'Incident assigned' : 'Incident unassigned');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update assignment'));
    } finally {
      setAssignSaving(false);
    }
  };

  const handlePostComment = async (values) => {
    try {
      const created = await incidentService.addComment(incident.incidentId, values.content);
      setComments((prev) => [...prev, created]);
      resetComment();
      const updatedActivity = await incidentService.getActivity(incident.incidentId);
      setActivity(updatedActivity || []);
      toast.success('Comment posted');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to post comment'));
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await incidentService.remove(incident.incidentId);
      toast.success(`Deleted ${incident.incidentId}`);
      navigate('/incidents', { replace: true });
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to delete incident'));
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-5 lg:grid-cols-3">
          <Skeleton className="h-96 rounded-lg lg:col-span-2" />
          <Skeleton className="h-96 rounded-lg" />
        </div>
      </div>
    );
  }

  if (error || !incident) {
    return (
      <div className="space-y-4">
        <Link to="/incidents" className="btn-secondary inline-flex text-xs">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to incidents
        </Link>
        <ErrorBanner message={error || 'Incident not found'} onRetry={loadAll} />
      </div>
    );
  }

  const editable = canEditIncident(user, incident);
  const transitions = ALLOWED_STATUS_TRANSITIONS[incident.status] || [];
  const isReopeningModal =
    (incident.status === 'resolved' || incident.status === 'closed') &&
    (targetStatus === 'open' || targetStatus === 'investigating');

  return (
    <div className="space-y-5">
      {/* Top breadcrumb & actions */}
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-start">
        <div className="space-y-2">
          <Link
            to="/incidents"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Incidents
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--accent)]">
              {incident.incidentId}
            </span>
            <SeverityBadge severity={incident.severity} />
            <StatusBadge status={incident.status} />
            {incident.reopenCount > 0 ? (
              <span className="rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-300">
                Reopened {incident.reopenCount}×
              </span>
            ) : null}
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            {incident.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {editable ? (
            <Link to={`/incidents/${incident.incidentId}/edit`} className="btn-secondary text-xs">
              <Edit3 className="h-3.5 w-3.5" />
              Edit
            </Link>
          ) : null}
          {isAdmin ? (
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="btn-secondary border-red-500/30 text-xs text-red-600 hover:bg-red-500/10 dark:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Main left column */}
        <div className="space-y-5 lg:col-span-2">
          {/* Description */}
          <section className="surface-card rounded-lg p-5">
            <h2 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Incident Description
            </h2>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-primary)]">
              {incident.description}
            </p>
          </section>

          {/* Resolution Notes (shown when present) */}
          {incident.resolutionNotes ? (
            <section className="surface-card rounded-lg border-emerald-500/30 bg-emerald-500/5 p-5">
              <div className="mb-2 flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                <h2 className="text-xs font-semibold uppercase tracking-wide">Resolution Notes</h2>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-primary)]">
                {incident.resolutionNotes}
              </p>
              {incident.resolvedAt ? (
                <p className="mt-2 text-xs text-[var(--text-secondary)]">
                  Resolved at {formatDateTime(incident.resolvedAt)}
                </p>
              ) : null}
            </section>
          ) : null}

          {/* Workflow Status Controls */}
          {editable && transitions.length > 0 ? (
            <section className="surface-card rounded-lg p-5">
              <h2 className="mb-1 text-sm font-semibold text-[var(--text-primary)]">
                Lifecycle Actions
              </h2>
              <p className="mb-3 text-xs text-[var(--text-secondary)]">
                Valid transitions from{' '}
                <strong className="text-[var(--text-primary)]">
                  {STATUS_LABELS[incident.status]}
                </strong>
                .
              </p>
              <div className="flex flex-wrap gap-2">
                {transitions.map((next) => {
                  const isReopen =
                    (incident.status === 'resolved' || incident.status === 'closed') &&
                    (next === 'open' || next === 'investigating');
                  const isResolve = next === 'resolved';
                  return (
                    <button
                      key={next}
                      type="button"
                      onClick={() => openStatusTransition(next)}
                      className={isResolve ? 'btn-primary text-xs' : 'btn-secondary text-xs'}
                    >
                      {isReopen ? <RotateCcw className="h-3.5 w-3.5" /> : null}
                      {isResolve ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
                      {isReopen
                        ? `Reopen (${STATUS_LABELS[next]})`
                        : `Move to ${STATUS_LABELS[next]}`}
                    </button>
                  );
                })}
              </div>
            </section>
          ) : null}

          {/* Comments */}
          <section className="surface-card rounded-lg p-5">
            <div className="mb-4 flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-[var(--text-muted)]" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Discussion ({comments.length})
              </h2>
            </div>

            {comments.length === 0 ? (
              <div className="mb-4">
                <EmptyState
                  title="No comments yet"
                  description="Share investigation findings, logs, or status updates with the team."
                />
              </div>
            ) : (
              <ul className="mb-5 space-y-3">
                {comments.map((comment) => (
                  <li
                    key={comment._id}
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3.5"
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Avatar name={comment.author?.name} size="xs" />
                        <span className="text-xs font-medium text-[var(--text-primary)]">
                          {comment.author?.name || 'Engineer'}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          {comment.author?.title || comment.author?.role}
                        </span>
                      </div>
                      <span className="tabular-nums text-[11px] text-[var(--text-muted)]">
                        {formatDateTime(comment.createdAt)}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap text-xs leading-relaxed text-[var(--text-secondary)]">
                      {comment.content}
                    </p>
                  </li>
                ))}
              </ul>
            )}

            <form onSubmit={handleCommentSubmit(handlePostComment)} className="space-y-2.5">
              <textarea
                rows={3}
                placeholder="Post an investigation note or update..."
                className="input-base resize-y text-xs"
                {...registerComment('content')}
              />
              {commentErrors.content ? (
                <p className="text-xs text-red-500">{commentErrors.content.message}</p>
              ) : null}
              <div className="flex justify-end">
                <button type="submit" disabled={postingComment} className="btn-primary text-xs">
                  {postingComment ? 'Posting...' : 'Post Comment'}
                </button>
              </div>
            </form>
          </section>
        </div>

        {/* Right metadata + timeline column */}
        <div className="space-y-5">
          {/* Metadata */}
          <section className="surface-card space-y-4 rounded-lg p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Details
            </h2>

            <dl className="space-y-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--text-secondary)]">Category</dt>
                <dd className="font-medium text-[var(--text-primary)]">
                  {CATEGORY_LABELS[incident.category] || incident.category}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--text-secondary)]">Service</dt>
                <dd className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-primary)]">
                  {incident.affectedService}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--text-secondary)]">Reported By</dt>
                <dd className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                  <Avatar name={incident.reportedBy?.name} size="xs" />
                  <span>{incident.reportedBy?.name || 'Unknown'}</span>
                </dd>
              </div>
              <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
                <dt className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                  <UserCheck className="h-3.5 w-3.5" />
                  Assigned Engineer
                </dt>
                <dd>
                  {isAdmin ? (
                    <select
                      value={incident.assignedTo?._id || ''}
                      onChange={(e) => handleAssign(e.target.value)}
                      disabled={assignSaving}
                      className="input-base text-xs"
                      aria-label="Assign engineer"
                    >
                      <option value="">Unassigned</option>
                      {engineers.map((eng) => (
                        <option key={eng._id} value={eng._id}>
                          {eng.name} ({eng.role})
                        </option>
                      ))}
                    </select>
                  ) : incident.assignedTo ? (
                    <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                      <Avatar name={incident.assignedTo.name} size="xs" />
                      <span>{incident.assignedTo.name}</span>
                    </div>
                  ) : (
                    <span className="text-[var(--text-muted)]">Unassigned</span>
                  )}
                </dd>
              </div>

              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[var(--text-secondary)]">Created</dt>
                  <dd className="tabular-nums text-[var(--text-primary)]">
                    {formatDateTime(incident.createdAt)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[var(--text-secondary)]">Last Updated</dt>
                  <dd className="tabular-nums text-[var(--text-primary)]">
                    {formatDateTime(incident.updatedAt)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[var(--text-secondary)]">Resolved</dt>
                  <dd className="tabular-nums text-[var(--text-primary)]">
                    {incident.resolvedAt ? formatDateTime(incident.resolvedAt) : '—'}
                  </dd>
                </div>
              </div>
            </dl>
          </section>

          {/* Activity Timeline */}
          <section className="surface-card rounded-lg p-5">
            <h2 className="mb-4 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Activity Timeline
            </h2>
            <ActivityTimeline logs={activity} />
          </section>
        </div>
      </div>

      {/* Status Transition Modal */}
      <Modal
        open={statusModalOpen}
        onClose={() => setStatusModalOpen(false)}
        title={`Transition to ${STATUS_LABELS[targetStatus] || targetStatus}`}
        description={
          targetStatus === 'resolved'
            ? 'Document root cause and remediation steps before marking this incident resolved.'
            : isReopeningModal
              ? 'This will clear the resolution timestamp and increment the reopen count.'
              : `Move ${incident.incidentId} from ${STATUS_LABELS[incident.status]} to ${STATUS_LABELS[targetStatus]}.`
        }
      >
        <form onSubmit={handleConfirmStatus} className="space-y-4">
          {statusError ? <ErrorBanner message={statusError} /> : null}

          {targetStatus === 'resolved' ? (
            <div>
              <label
                htmlFor="resolutionNotes"
                className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
              >
                Resolution Notes <span className="text-red-500">*</span>
              </label>
              <textarea
                id="resolutionNotes"
                rows={4}
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                placeholder="Describe root cause, fix applied, and verification completed (min 10 characters)..."
                className="input-base text-xs"
                required
              />
            </div>
          ) : null}

          {isReopeningModal ? (
            <div>
              <label
                htmlFor="reopenReason"
                className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
              >
                Reason for Reopening (optional)
              </label>
              <textarea
                id="reopenReason"
                rows={3}
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder="Explain why the incident is being reopened..."
                className="input-base text-xs"
              />
            </div>
          ) : null}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setStatusModalOpen(false)}
              className="btn-secondary text-xs"
              disabled={statusSaving}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary text-xs" disabled={statusSaving}>
              {statusSaving ? 'Updating...' : 'Confirm Transition'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete confirmation */}
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title={`Delete ${incident.incidentId}?`}
        message="This permanently removes the incident along with its comments and activity history. This action cannot be undone."
        confirmLabel="Delete Incident"
        destructive
        loading={deleting}
      />
    </div>
  );
}
