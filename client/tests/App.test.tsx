import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import * as healthService from '../src/services/health.service';

describe('StagePass Phase 1 App', () => {
  it('renders StagePass branding and live system health data', async () => {
    const fetchSpy = vi.spyOn(healthService, 'fetchHealthStatus').mockResolvedValue({
      status: 'ok',
      service: 'stagepass-api',
      version: '1.0.0',
      environment: 'test',
      uptimeSeconds: 42,
      timestamp: '2026-12-09T08:00:00.000Z',
      database: 'connected',
    });

    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );

    expect(screen.getByText('StagePass Event Ticketing Platform')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('stagepass-api')).toBeInTheDocument();
    });
    expect(screen.getByText('Connected')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /refresh status/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(2);
    });
  });

  it('displays an error banner when the backend health endpoint is unreachable', async () => {
    vi.spyOn(healthService, 'fetchHealthStatus').mockRejectedValueOnce(
      new Error('Network Error'),
    );

    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('API Unreachable')).toBeInTheDocument();
    });
  });
});
