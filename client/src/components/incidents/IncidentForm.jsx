import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { CATEGORY_OPTIONS, SEVERITY_OPTIONS } from '../../utils/constants';
import { incidentFormSchema } from '../../validators/schemas';

export function IncidentForm({
  defaultValues,
  onSubmit,
  submitting = false,
  submitLabel = 'Create Incident',
  onCancel,
  showAssignee = false,
  engineers = [],
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(incidentFormSchema),
    defaultValues: {
      title: '',
      description: '',
      severity: 'medium',
      category: 'api_failure',
      affectedService: '',
      assignedTo: '',
      ...defaultValues,
    },
  });

  const handleFormSubmit = (values) => {
    const payload = {
      title: values.title,
      description: values.description,
      severity: values.severity,
      category: values.category,
      affectedService: values.affectedService,
    };
    if (showAssignee) {
      payload.assignedTo = values.assignedTo ? values.assignedTo : null;
    }
    onSubmit(payload);
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-5" noValidate>
      <div>
        <label
          htmlFor="title"
          className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
        >
          Incident Title <span className="text-red-500">*</span>
        </label>
        <input
          id="title"
          type="text"
          placeholder="e.g., Production API Gateway returning 502 errors"
          className="input-base"
          {...register('title')}
        />
        {errors.title ? <p className="mt-1 text-xs text-red-500">{errors.title.message}</p> : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="severity"
            className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
          >
            Severity <span className="text-red-500">*</span>
          </label>
          <select id="severity" className="input-base" {...register('severity')}>
            {SEVERITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label} — {option.description}
              </option>
            ))}
          </select>
          {errors.severity ? (
            <p className="mt-1 text-xs text-red-500">{errors.severity.message}</p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="category"
            className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
          >
            Category <span className="text-red-500">*</span>
          </label>
          <select id="category" className="input-base" {...register('category')}>
            {CATEGORY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {errors.category ? (
            <p className="mt-1 text-xs text-red-500">{errors.category.message}</p>
          ) : null}
        </div>
      </div>

      <div className={`grid gap-4 ${showAssignee ? 'sm:grid-cols-2' : ''}`}>
        <div>
          <label
            htmlFor="affectedService"
            className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
          >
            Affected Service <span className="text-red-500">*</span>
          </label>
          <input
            id="affectedService"
            type="text"
            placeholder="e.g., api-gateway, auth-service, orders-db"
            className="input-base font-mono text-xs"
            {...register('affectedService')}
          />
          {errors.affectedService ? (
            <p className="mt-1 text-xs text-red-500">{errors.affectedService.message}</p>
          ) : null}
        </div>

        {showAssignee ? (
          <div>
            <label
              htmlFor="assignedTo"
              className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
            >
              Assign Engineer (optional)
            </label>
            <select id="assignedTo" className="input-base" {...register('assignedTo')}>
              <option value="">Unassigned</option>
              {engineers.map((eng) => (
                <option key={eng._id} value={eng._id}>
                  {eng.name} ({eng.role})
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      <div>
        <label
          htmlFor="description"
          className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
        >
          Description <span className="text-red-500">*</span>
        </label>
        <textarea
          id="description"
          rows={6}
          placeholder="Describe observed impact, error rates, affected regions, and initial diagnostics..."
          className="input-base resize-y"
          {...register('description')}
        />
        {errors.description ? (
          <p className="mt-1 text-xs text-red-500">{errors.description.message}</p>
        ) : null}
      </div>

      <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-4">
        {onCancel ? (
          <button type="button" onClick={onCancel} className="btn-secondary" disabled={submitting}>
            Cancel
          </button>
        ) : null}
        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
}
