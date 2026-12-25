import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext } from '../src/context/AuthContext';
import { ToastProvider } from '../src/context/ToastContext';
import { LoginPage } from '../src/pages/LoginPage';
import { RegisterPage } from '../src/pages/RegisterPage';
import { formatDurationHours, getInitials } from '../src/utils/format';

describe('Auth Pages & Utility Helpers', () => {
  it('validates LoginPage email and password fields before submitting', async () => {
    const user = userEvent.setup();
    const mockLogin = vi.fn();

    render(
      <ToastProvider>
        <AuthContext.Provider value={{ login: mockLogin, user: null, loading: false }}>
          <MemoryRouter>
            <LoginPage />
          </MemoryRouter>
        </AuthContext.Provider>
      </ToastProvider>
    );

    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('shows mismatch error on RegisterPage when passwords differ', async () => {
    const user = userEvent.setup();
    const mockRegister = vi.fn();

    render(
      <ToastProvider>
        <AuthContext.Provider value={{ register: mockRegister, user: null, loading: false }}>
          <MemoryRouter>
            <RegisterPage />
          </MemoryRouter>
        </AuthContext.Provider>
      </ToastProvider>
    );

    await user.type(screen.getByLabelText(/full name/i), 'Alex Rivera');
    await user.type(screen.getByLabelText(/work email/i), 'alex@cloudops.test');
    await user.type(screen.getByLabelText(/^password$/i), 'Password123');
    await user.type(screen.getByLabelText(/confirm password/i), 'Different123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('formats durations and initials accurately, handling null MTTR', () => {
    expect(formatDurationHours(null)).toBe('N/A');
    expect(formatDurationHours(0.5)).toBe('30m');
    expect(formatDurationHours(2.4)).toBe('2.4h');
    expect(formatDurationHours(27)).toBe('1d 3h');
    expect(getInitials('Priya Menon')).toBe('PM');
    expect(getInitials('')).toBe('?');
  });
});
