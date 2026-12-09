import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import * as authService from '../src/services/auth.service';
import * as healthService from '../src/services/health.service';

describe('StagePass Phase 2 Frontend Authentication', () => {
  beforeEach(() => {
    vi.spyOn(healthService, 'fetchHealthStatus').mockResolvedValue({
      status: 'ok',
      service: 'stagepass-api',
      version: '1.0.0',
      environment: 'test',
      uptimeSeconds: 10,
      timestamp: '2026-12-09T10:00:00.000Z',
      database: 'connected',
    });
  });

  it('redirects unauthenticated users from /dashboard to /login and supports password toggle', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockRejectedValueOnce(new Error('Unauthorized'));

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Sign in to StagePass')).toBeInTheDocument();
    });

    const passwordInput = screen.getByLabelText('Password') as HTMLInputElement;
    expect(passwordInput.type).toBe('password');

    fireEvent.click(screen.getByRole('button', { name: /show password/i }));
    expect(passwordInput.type).toBe('text');
  });

  it('allows a user to log in and navigate to /dashboard, then log out', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockRejectedValueOnce(new Error('Unauthorized'));
    const loginSpy = vi.spyOn(authService, 'loginUser').mockResolvedValueOnce({
      id: 'user-1',
      name: 'Alex Morgan',
      email: 'alex@stagepass.io',
      role: 'USER',
      createdAt: '2026-12-09T10:00:00.000Z',
      updatedAt: '2026-12-09T10:00:00.000Z',
    });
    const logoutSpy = vi.spyOn(authService, 'logoutUser').mockResolvedValueOnce();

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Sign in to StagePass')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'alex@stagepass.io' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'Password123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(loginSpy).toHaveBeenCalledWith({
        email: 'alex@stagepass.io',
        password: 'Password123!',
      });
      expect(screen.getByText('Welcome, Alex Morgan')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /sign out/i }));

    await waitFor(() => {
      expect(logoutSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Sign in to StagePass')).toBeInTheDocument();
    });
  });

  it('blocks USER role from /admin and renders Access Denied', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockResolvedValueOnce({
      id: 'user-1',
      name: 'Alex Morgan',
      email: 'alex@stagepass.io',
      role: 'USER',
      createdAt: '2026-12-09T10:00:00.000Z',
      updatedAt: '2026-12-09T10:00:00.000Z',
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Access Denied')).toBeInTheDocument();
    });
  });

  it('validates registration form password length before submitting', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockRejectedValueOnce(new Error('Unauthorized'));
    const registerSpy = vi.spyOn(authService, 'registerUser');

    render(
      <MemoryRouter initialEntries={['/register']}>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Create your StagePass account')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Maya Chen' } });
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'maya@stagepass.io' },
    });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'short' } });
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'short' } });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByText('Password must be at least 8 characters.')).toBeInTheDocument();
    expect(registerSpy).not.toHaveBeenCalled();
  });
});
