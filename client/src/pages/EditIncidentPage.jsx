import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { incidentService } from '../services/incidentService';
import { canEditIncident } from '../utils/constants';
import { extractApiError } from '../utils/format';
import { EmptyState, ErrorBanner, PageHeader, Skeleton } from '../components/common/Feedback';
import { IncidentForm } from '../components/incidents/IncidentForm';

export function EditIncidentPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [incident, setIncident] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const data = await incidentService.getById(id);
        if (active) setIncident(data);
      } catch (err) {
        if (active) setError(extractApiError(err, 'Unable to load incident'));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  const handleUpdate = async (payload) => {
    setSubmitting(true);
    setError('');
    try {
      const updated = await incidentService.update(id, payload);
      toast.success(`Updated ${updated.incidentId}`);
      navigate(`/incidents/${updated.incidentId}`);
    } catch (err) {
      setError(extractApiError(err, 'Failed to update incident'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full rounded-lg" />
      </div>
    );
  }

  if (!incident) {
    return (
      <div className="mx-auto max-w-3xl">
        <ErrorBanner message={error || 'Incident not found'} />
        <Link to="/incidents" className="btn-secondary mt-4 text-xs">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to incidents
        </Link>
      </div>
    );
  }

  if (!canEditIncident(user, incident)) {
    return (
      <div className="mx-auto max-w-2xl py-8">
        <EmptyState
          title="Permission denied"
          description="Only administrators, the reporter, or the assigned engineer can modify this incident."
          action={
            <Link to={`/incidents/${incident.incidentId}`} className="btn-secondary text-xs">
              Return to {incident.incidentId}
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader
        title={`Edit ${incident.incidentId}`}
        subtitle="Update incident details, category, affected service, or severity."
        actions={
          <Link to={`/incidents/${incident.incidentId}`} className="btn-secondary text-xs">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Link>
        }
      />

      {error ? <ErrorBanner message={error} /> : null}

      <div className="surface-card rounded-lg p-6">
        <IncidentForm
          defaultValues={{
            title: incident.title,
            description: incident.description,
            severity: incident.severity,
            category: incident.category,
            affectedService: incident.affectedService,
          }}
          onSubmit={handleUpdate}
          submitting={submitting}
          submitLabel="Save Changes"
          onCancel={() => navigate(`/incidents/${incident.incidentId}`)}
        />
      </div>
    </div>
  );
}
