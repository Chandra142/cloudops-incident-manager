import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Monitor, Moon, Shield, Sun } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useToast } from '../hooks/useToast';
import { userService } from '../services/userService';
import { extractApiError, formatDateTime } from '../utils/format';
import { passwordChangeSchema, profileFormSchema } from '../validators/schemas';
import { RoleBadge } from '../components/common/Badges';
import { ErrorBanner, PageHeader } from '../components/common/Feedback';

export function SettingsPage() {
  const { user, setUser } = useAuth();
  const { preference, setTheme } = useTheme();
  const toast = useToast();

  const [profileError, setProfileError] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const profileForm = useForm({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      name: user?.name || '',
      title: user?.title || 'Cloud Engineer',
      department: user?.department || 'Infrastructure',
    },
  });

  const passwordForm = useForm({
    resolver: zodResolver(passwordChangeSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSaveProfile = async (values) => {
    setProfileError('');
    try {
      const updated = await userService.updateProfile(values);
      setUser(updated);
      toast.success('Profile updated');
    } catch (err) {
      setProfileError(extractApiError(err, 'Failed to update profile'));
    }
  };

  const onChangePassword = async (values) => {
    setPasswordError('');
    try {
      await userService.updateProfile({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      passwordForm.reset();
      toast.success('Password updated successfully');
    } catch (err) {
      setPasswordError(extractApiError(err, 'Failed to update password'));
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Profile & Settings"
        subtitle="Manage your profile details, security credentials, and display theme."
      />

      {/* Profile section */}
      <section className="surface-card rounded-lg p-6">
        <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Profile Details</h2>
            <p className="text-xs text-[var(--text-secondary)]">{user?.email}</p>
          </div>
          <RoleBadge role={user?.role} />
        </div>

        {profileError ? (
          <div className="mb-4">
            <ErrorBanner message={profileError} />
          </div>
        ) : null}

        <form onSubmit={profileForm.handleSubmit(onSaveProfile)} className="space-y-4">
          <div>
            <label
              htmlFor="profileName"
              className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
            >
              Full Name
            </label>
            <input
              id="profileName"
              type="text"
              className="input-base"
              {...profileForm.register('name')}
            />
            {profileForm.formState.errors.name ? (
              <p className="mt-1 text-xs text-red-500">
                {profileForm.formState.errors.name.message}
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profileTitle"
                className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
              >
                Job Title
              </label>
              <input
                id="profileTitle"
                type="text"
                className="input-base"
                {...profileForm.register('title')}
              />
              {profileForm.formState.errors.title ? (
                <p className="mt-1 text-xs text-red-500">
                  {profileForm.formState.errors.title.message}
                </p>
              ) : null}
            </div>
            <div>
              <label
                htmlFor="profileDept"
                className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
              >
                Department
              </label>
              <input
                id="profileDept"
                type="text"
                className="input-base"
                {...profileForm.register('department')}
              />
              {profileForm.formState.errors.department ? (
                <p className="mt-1 text-xs text-red-500">
                  {profileForm.formState.errors.department.message}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="btn-primary text-xs"
              disabled={profileForm.formState.isSubmitting}
            >
              {profileForm.formState.isSubmitting ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </section>

      {/* Appearance */}
      <section className="surface-card rounded-lg p-6">
        <h2 className="mb-1 text-sm font-semibold text-[var(--text-primary)]">Appearance</h2>
        <p className="mb-4 text-xs text-[var(--text-secondary)]">
          Choose how CloudOps looks in your browser.
        </p>

        <div className="grid grid-cols-3 gap-3">
          {[
            { value: 'light', label: 'Light', icon: Sun },
            { value: 'dark', label: 'Dark', icon: Moon },
            { value: 'system', label: 'System', icon: Monitor },
          ].map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => setTheme(value)}
              className={`flex flex-col items-center gap-2 rounded-md border px-3 py-3 text-xs font-medium transition ${
                preference === value
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* Security / Change Password */}
      <section className="surface-card rounded-lg p-6">
        <div className="mb-4 flex items-center gap-2">
          <Shield className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Change Password</h2>
        </div>

        {passwordError ? (
          <div className="mb-4">
            <ErrorBanner message={passwordError} />
          </div>
        ) : null}

        <form onSubmit={passwordForm.handleSubmit(onChangePassword)} className="space-y-4">
          <div>
            <label
              htmlFor="currentPassword"
              className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
            >
              Current Password
            </label>
            <input
              id="currentPassword"
              type="password"
              autoComplete="current-password"
              className="input-base"
              {...passwordForm.register('currentPassword')}
            />
            {passwordForm.formState.errors.currentPassword ? (
              <p className="mt-1 text-xs text-red-500">
                {passwordForm.formState.errors.currentPassword.message}
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="newPassword"
                className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
              >
                New Password
              </label>
              <input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                className="input-base"
                {...passwordForm.register('newPassword')}
              />
              {passwordForm.formState.errors.newPassword ? (
                <p className="mt-1 text-xs text-red-500">
                  {passwordForm.formState.errors.newPassword.message}
                </p>
              ) : null}
            </div>
            <div>
              <label
                htmlFor="confirmNewPassword"
                className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
              >
                Confirm New Password
              </label>
              <input
                id="confirmNewPassword"
                type="password"
                autoComplete="new-password"
                className="input-base"
                {...passwordForm.register('confirmPassword')}
              />
              {passwordForm.formState.errors.confirmPassword ? (
                <p className="mt-1 text-xs text-red-500">
                  {passwordForm.formState.errors.confirmPassword.message}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-[var(--text-muted)]">
              Account created {formatDateTime(user?.createdAt)}
            </span>
            <button
              type="submit"
              className="btn-primary text-xs"
              disabled={passwordForm.formState.isSubmitting}
            >
              {passwordForm.formState.isSubmitting ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
