import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { extractApiError } from '../utils/format';
import { loginFormSchema } from '../validators/schemas';
import { ErrorBanner } from '../components/common/Feedback';

export function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState('');

  const destination = location.state?.from || '/';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const user = await login(values);
      toast.success(`Welcome back, ${user.name}`);
      navigate(destination, { replace: true });
    } catch (err) {
      setServerError(extractApiError(err, 'Invalid email or password'));
    }
  };

  return (
    <div className="surface-card rounded-lg p-6 shadow-sm">
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">Sign in to CloudOps</h2>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Access your incident dashboard and operational workflows.
        </p>
      </div>

      {serverError ? (
        <div className="mb-4">
          <ErrorBanner message={serverError} />
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
          >
            Work Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="engineer@company.com"
            className="input-base"
            {...register('email')}
          />
          {errors.email ? (
            <p className="mt-1 text-xs text-red-500">{errors.email.message}</p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
          >
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            className="input-base"
            {...register('password')}
          />
          {errors.password ? (
            <p className="mt-1 text-xs text-red-500">{errors.password.message}</p>
          ) : null}
        </div>

        <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
          {isSubmitting ? 'Signing in...' : 'Sign In'}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-[var(--text-secondary)]">
        Need an engineer account?{' '}
        <Link to="/register" className="font-medium text-[var(--accent)] hover:underline">
          Create account
        </Link>
      </p>
    </div>
  );
}
