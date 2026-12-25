import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { extractApiError } from '../utils/format';
import { registerFormSchema } from '../validators/schemas';
import { ErrorBanner } from '../components/common/Feedback';

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      name: '',
      email: '',
      title: '',
      department: '',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const payload = {
        name: values.name,
        email: values.email,
        password: values.password,
      };
      if (values.title?.trim()) payload.title = values.title.trim();
      if (values.department?.trim()) payload.department = values.department.trim();

      const user = await registerUser(payload);
      toast.success(`Account created for ${user.name}`);
      navigate('/', { replace: true });
    } catch (err) {
      setServerError(extractApiError(err, 'Unable to create account'));
    }
  };

  return (
    <div className="surface-card rounded-lg p-6 shadow-sm">
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">
          Create engineer account
        </h2>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Public registration provisions standard Engineer access.
        </p>
      </div>

      {serverError ? (
        <div className="mb-4">
          <ErrorBanner message={serverError} />
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5" noValidate>
        <div>
          <label
            htmlFor="name"
            className="mb-1 block text-xs font-medium text-[var(--text-primary)]"
          >
            Full Name
          </label>
          <input
            id="name"
            type="text"
            autoComplete="name"
            placeholder="Alex Rivera"
            className="input-base"
            {...register('name')}
          />
          {errors.name ? <p className="mt-1 text-xs text-red-500">{errors.name.message}</p> : null}
        </div>

        <div>
          <label
            htmlFor="email"
            className="mb-1 block text-xs font-medium text-[var(--text-primary)]"
          >
            Work Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="alex@company.com"
            className="input-base"
            {...register('email')}
          />
          {errors.email ? (
            <p className="mt-1 text-xs text-red-500">{errors.email.message}</p>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="title"
              className="mb-1 block text-xs font-medium text-[var(--text-primary)]"
            >
              Role Title <span className="text-[var(--text-muted)]">(opt)</span>
            </label>
            <input
              id="title"
              type="text"
              placeholder="SRE Engineer"
              className="input-base"
              {...register('title')}
            />
          </div>
          <div>
            <label
              htmlFor="department"
              className="mb-1 block text-xs font-medium text-[var(--text-primary)]"
            >
              Department <span className="text-[var(--text-muted)]">(opt)</span>
            </label>
            <input
              id="department"
              type="text"
              placeholder="Infrastructure"
              className="input-base"
              {...register('department')}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1 block text-xs font-medium text-[var(--text-primary)]"
          >
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            placeholder="Min 8 chars, upper, lower & number"
            className="input-base"
            {...register('password')}
          />
          {errors.password ? (
            <p className="mt-1 text-xs text-red-500">{errors.password.message}</p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="confirmPassword"
            className="mb-1 block text-xs font-medium text-[var(--text-primary)]"
          >
            Confirm Password
          </label>
          <input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            placeholder="Repeat password"
            className="input-base"
            {...register('confirmPassword')}
          />
          {errors.confirmPassword ? (
            <p className="mt-1 text-xs text-red-500">{errors.confirmPassword.message}</p>
          ) : null}
        </div>

        <button type="submit" disabled={isSubmitting} className="btn-primary mt-1 w-full">
          {isSubmitting ? 'Creating account...' : 'Create Account'}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-[var(--text-secondary)]">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-[var(--accent)] hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
