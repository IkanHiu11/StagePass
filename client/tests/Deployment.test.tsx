import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import vercelConfig from '../vercel.json';
import App from '../src/App';
import * as authService from '../src/services/auth.service';
import * as healthService from '../src/services/health.service';

describe('StagePass Phase 10 Admin Navigation & Vercel Proxy Config', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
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

  it('shows /admin/payments navigation link to ADMIN users and hides it from USER role', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockResolvedValueOnce({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@stagepass.io',
      role: 'ADMIN',
      createdAt: '2026-12-09T10:00:00.000Z',
      updatedAt: '2026-12-09T10:00:00.000Z',
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      const paymentsLink = screen.getByRole('link', { name: 'Payments' });
      expect(paymentsLink).toHaveAttribute('href', '/admin/payments');
    });
    unmount();

    vi.spyOn(authService, 'getCurrentUser').mockResolvedValueOnce({
      id: 'user-1',
      name: 'Regular User',
      email: 'alex@stagepass.io',
      role: 'USER',
      createdAt: '2026-12-09T10:00:00.000Z',
      updatedAt: '2026-12-09T10:00:00.000Z',
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Regular User')).toBeInTheDocument();
    });
    expect(screen.queryByRole('link', { name: 'Payments' })).not.toBeInTheDocument();
  });

  it('configures Vercel /api/* rewrite proxy and SPA fallback in vercel.json', () => {
    expect(vercelConfig.rewrites).toEqual([
      {
        source: '/api/(.*)',
        destination: 'https://stagepass-api.onrender.com/api/$1',
      },
      {
        source: '/(.*)',
        destination: '/index.html',
      },
    ]);
  });
});
