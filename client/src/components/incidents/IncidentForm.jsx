import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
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
    control,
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

  const titleValue = useWatch({ control, name: 'title' }) ?? '';
  const descriptionValue = useWatch({ control, name: 'description' }) ?? '';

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
    <form
      onSubmit={handleSubmit(handleFormSubmit)}
      className="space-y-5"
      noValidate
      aria-busy={submitting}
    >
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label htmlFor="title" className="block text-xs font-medium text-[var(--text-primary)]">
            Incident Title <span className="text-red-700 dark:text-red-400">*</span>
          </label>
          <span id="title-count" className="tabular-nums text-[11px] text-[var(--text-secondary)]">
            {titleValue.trim().length} / 160
          </span>
        </div>
        <input
          id="title"
          type="text"
          required
          aria-invalid={Boolean(errors.title)}
          aria-describedby={errors.title ? 'title-count title-error' : 'title-count'}
          placeholder="e.g., Production API Gateway returning 502 errors"
          className="input-base"
          {...register('title')}
        />
        {errors.title ? (
          <p id="title-error" className="mt-1 text-xs text-red-700 dark:text-red-400">
            {errors.title.message}
          </p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="severity"
            className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
          >
            Severity <span className="text-red-700 dark:text-red-400">*</span>
          </label>
          <select
            id="severity"
            required
            aria-invalid={Boolean(errors.severity)}
            aria-describedby={errors.severity ? 'severity-error' : undefined}
            className="input-base"
            {...register('severity')}
          >
            {SEVERITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label} — {option.description}
              </option>
            ))}
          </select>
          {errors.severity ? (
            <p id="severity-error" className="mt-1 text-xs text-red-700 dark:text-red-400">
              {errors.severity.message}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="category"
            className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
          >
            Category <span className="text-red-700 dark:text-red-400">*</span>
          </label>
          <select
            id="category"
            required
            aria-invalid={Boolean(errors.category)}
            aria-describedby={errors.category ? 'category-error' : undefined}
            className="input-base"
            {...register('category')}
          >
            {CATEGORY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {errors.category ? (
            <p id="category-error" className="mt-1 text-xs text-red-700 dark:text-red-400">
              {errors.category.message}
            </p>
          ) : null}
        </div>
      </div>

      <div className={`grid gap-4 ${showAssignee ? 'sm:grid-cols-2' : ''}`}>
        <div>
          <label
            htmlFor="affectedService"
            className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
          >
            Affected Service <span className="text-red-700 dark:text-red-400">*</span>
          </label>
          <input
            id="affectedService"
            type="text"
            required
            aria-invalid={Boolean(errors.affectedService)}
            aria-describedby={errors.affectedService ? 'affectedService-error' : undefined}
            placeholder="e.g., api-gateway, auth-service, orders-db"
            className="input-base font-mono text-xs"
            {...register('affectedService')}
          />
          {errors.affectedService ? (
            <p id="affectedService-error" className="mt-1 text-xs text-red-700 dark:text-red-400">
              {errors.affectedService.message}
            </p>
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
              {engineers
                .filter((eng) => eng.isActive !== false)
                .map((eng) => (
                  <option key={eng._id} value={eng._id}>
                    {eng.name} ({eng.role})
                  </option>
                ))}
            </select>
          </div>
        ) : null}
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label
            htmlFor="description"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Description <span className="text-red-700 dark:text-red-400">*</span>
          </label>
          <span
            id="description-count"
            className="tabular-nums text-[11px] text-[var(--text-secondary)]"
          >
            {descriptionValue.trim().length} / 5000
          </span>
        </div>
        <textarea
          id="description"
          rows={6}
          required
          aria-invalid={Boolean(errors.description)}
          aria-describedby={
            errors.description ? 'description-count description-error' : 'description-count'
          }
          placeholder="Describe observed impact, error rates, affected regions, and initial diagnostics..."
          className="input-base resize-y"
          {...register('description')}
        />
        {errors.description ? (
          <p id="description-error" className="mt-1 text-xs text-red-700 dark:text-red-400">
            {errors.description.message}
          </p>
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
