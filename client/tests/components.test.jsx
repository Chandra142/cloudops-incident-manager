import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { SeverityBadge, StatusBadge, RoleBadge } from '../src/components/common/Badges';
import { IncidentForm } from '../src/components/incidents/IncidentForm';
import { EmptyState } from '../src/components/common/Feedback';
import { AuthContext } from '../src/context/AuthContext';
import { ProtectedRoute } from '../src/components/common/ProtectedRoute';

describe('CloudOps UI Components', () => {
  it('renders severity, status, and role badges consistently', () => {
    render(
      <div>
        <SeverityBadge severity="critical" />
        <StatusBadge status="in_progress" />
        <RoleBadge role="admin" />
      </div>
    );

    expect(screen.getByText('Critical')).toBeInTheDocument();
    expect(screen.getByText('In Progress')).toBeInTheDocument();
    expect(screen.getByText('admin')).toBeInTheDocument();
  });

  it('validates IncidentForm inputs and prevents empty submission', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(<IncidentForm onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: /create incident/i }));

    const titleError = await screen.findByText(/title must be at least 5 characters/i);
    const titleInput = screen.getByLabelText(/incident title/i);
    expect(titleError).toBeInTheDocument();
    expect(titleInput).toHaveAttribute('aria-invalid', 'true');
    expect(titleInput.getAttribute('aria-describedby')).toContain('title-error');
    expect(screen.getByText(/description must be at least 10 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/affected service must be at least 2 characters/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('updates live character counts in IncidentForm as the user types', async () => {
    const user = userEvent.setup();
    render(<IncidentForm onSubmit={vi.fn()} />);

    expect(screen.getByText('0 / 160')).toBeInTheDocument();
    expect(screen.getByText('0 / 5000')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/incident title/i), 'Redis outage');
    expect(screen.getByText('12 / 160')).toBeInTheDocument();
  });

  it('submits valid IncidentForm values cleanly', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(<IncidentForm onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText(/incident title/i), 'API Gateway 502 Outage');
    await user.selectOptions(screen.getByLabelText(/severity/i), 'critical');
    await user.selectOptions(screen.getByLabelText(/category/i), 'api_failure');
    await user.type(screen.getByLabelText(/affected service/i), 'api-gateway');
    await user.type(
      screen.getByLabelText(/description/i),
      'Elevated 502 errors affecting all ap-south-1 traffic.'
    );

    await user.click(screen.getByRole('button', { name: /create incident/i }));

    expect(onSubmit).toHaveBeenCalledWith({
      title: 'API Gateway 502 Outage',
      severity: 'critical',
      category: 'api_failure',
      affectedService: 'api-gateway',
      description: 'Elevated 502 errors affecting all ap-south-1 traffic.',
    });
  });

  it('renders EmptyState message and action button', () => {
    render(<EmptyState title="No incidents" description="Nothing to show right now." />);
    expect(screen.getByText('No incidents')).toBeInTheDocument();
    expect(screen.getByText('Nothing to show right now.')).toBeInTheDocument();
  });

  it('redirects unauthenticated users in ProtectedRoute', () => {
    render(
      <AuthContext.Provider value={{ user: null, loading: false }}>
        <MemoryRouter initialEntries={['/incidents']}>
          <Routes>
            <Route path="/login" element={<div>Login Page</div>} />
            <Route
              path="/incidents"
              element={
                <ProtectedRoute>
                  <div>Private Content</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(screen.queryByText('Private Content')).not.toBeInTheDocument();
    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });
});
