import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { incidentService } from '../services/incidentService';
import { userService } from '../services/userService';
import { extractApiError } from '../utils/format';
import { ErrorBanner, PageHeader } from '../components/common/Feedback';
import { IncidentForm } from '../components/incidents/IncidentForm';

export function CreateIncidentPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [engineers, setEngineers] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');

  useEffect(() => {
    if (!isAdmin) return;
    userService
      .list()
      .then((list) => setEngineers(list || []))
      .catch(() => setEngineers([]));
  }, [isAdmin]);

  const handleCreate = async (payload) => {
    setSubmitting(true);
    setServerError('');
    try {
      const incident = await incidentService.create(payload);
      toast.success(`Created ${incident.incidentId}`);
      navigate(`/incidents/${incident.incidentId}`);
    } catch (err) {
      setServerError(extractApiError(err, 'Failed to create incident'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader
        title="Create Incident"
        subtitle="Report a new infrastructure incident. A unique INC-ID will be generated automatically."
      />

      {serverError ? <ErrorBanner message={serverError} /> : null}

      <div className="surface-card rounded-lg p-6">
        <IncidentForm
          onSubmit={handleCreate}
          submitting={submitting}
          submitLabel="Create Incident"
          onCancel={() => navigate('/incidents')}
          showAssignee={isAdmin}
          engineers={engineers}
        />
      </div>
    </div>
  );
}
