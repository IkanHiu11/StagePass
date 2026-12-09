import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import * as authService from '../src/services/auth.service';
import * as healthService from '../src/services/health.service';
import * as ticketService from '../src/services/ticket.service';
import type { Ticket } from '../src/types/models';

const SAMPLE_TICKET: Ticket = {
  id: '66666666-6666-4666-8666-666666666601',
  transactionId: '55555555-5555-4555-8555-555555555503',
  eventId: '44444444-4444-4444-8444-444444444401',
  ticketCode: 'TKT-2027-VALID01',
  qrCode: 'data:image/png;base64,VALIDQR',
  status: 'VALID',
  issuedAt: '2027-02-01T11:00:00.000Z',
  checkedInAt: null,
  checkedInById: null,
  createdAt: '2027-02-01T11:00:00.000Z',
  event: {
    id: '44444444-4444-4444-8444-444444444401',
    eventName: 'StagePass Live Concert',
    eventDate: '2027-09-15T19:00:00.000Z',
    endDate: null,
    venue: 'Symphony Hall',
    city: 'Seattle',
    category: 'Music',
    status: 'PUBLISHED',
  },
  transaction: {
    id: '55555555-5555-4555-8555-555555555503',
    transactionCode: 'SP-2027-VER01',
    userId: 'user-1',
    status: 'VERIFIED',
    attendeeName: 'Alex Morgan',
    attendeeEmail: 'alex@stagepass.io',
    bookedAt: '2027-02-01T10:00:00.000Z',
    verifiedAt: '2027-02-01T11:00:00.000Z',
  },
};

describe('StagePass Phase 6 E-Tickets & Admin Check-In Frontend', () => {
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

  it('renders empty state when user has no e-tickets', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
      id: 'user-1',
      name: 'Alex Morgan',
      email: 'alex@stagepass.io',
      role: 'USER',
      createdAt: '2026-12-09T10:00:00.000Z',
      updatedAt: '2026-12-09T10:00:00.000Z',
    });
    vi.spyOn(ticketService, 'fetchMyTickets').mockResolvedValue({
      tickets: [],
      meta: { page: 1, limit: 12, total: 0, totalPages: 1 },
    });

    render(
      <MemoryRouter initialEntries={['/tickets']}>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('No e-tickets yet')).toBeInTheDocument();
    });
  });

  it('renders ticket list and navigates to ticket detail with QR code display', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
      id: 'user-1',
      name: 'Alex Morgan',
      email: 'alex@stagepass.io',
      role: 'USER',
      createdAt: '2026-12-09T10:00:00.000Z',
      updatedAt: '2026-12-09T10:00:00.000Z',
    });
    vi.spyOn(ticketService, 'fetchMyTickets').mockResolvedValue({
      tickets: [SAMPLE_TICKET],
      meta: { page: 1, limit: 12, total: 1, totalPages: 1 },
    });
    vi.spyOn(ticketService, 'fetchMyTicketById').mockResolvedValue(SAMPLE_TICKET);

    render(
      <MemoryRouter initialEntries={['/tickets']}>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('TKT-2027-VALID01')).toBeInTheDocument();
      expect(screen.getByText('StagePass Live Concert')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('link', { name: /view e-ticket/i }));

    await waitFor(() => {
      expect(screen.getByAltText('QR Code for TKT-2027-VALID01')).toBeInTheDocument();
      expect(screen.getAllByText('Alex Morgan').length).toBeGreaterThanOrEqual(2);
    });
  });

  it('blocks regular USER from /admin/check-in', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
      id: 'user-1',
      name: 'Alex Morgan',
      email: 'alex@stagepass.io',
      role: 'USER',
      createdAt: '2026-12-09T10:00:00.000Z',
      updatedAt: '2026-12-09T10:00:00.000Z',
    });

    render(
      <MemoryRouter initialEntries={['/admin/check-in']}>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Access Denied')).toBeInTheDocument();
    });
  });

  it('allows ADMIN to verify ticket via manual token entry and displays success and error states', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@stagepass.io',
      role: 'ADMIN',
      createdAt: '2026-12-09T10:00:00.000Z',
      updatedAt: '2026-12-09T10:00:00.000Z',
    });

    const verifySpy = vi
      .spyOn(ticketService, 'verifyTicketCheckIn')
      .mockResolvedValueOnce({
        ...SAMPLE_TICKET,
        status: 'USED',
        checkedInAt: '2027-09-15T18:45:00.000Z',
        checkedInById: 'admin-1',
      })
      .mockRejectedValueOnce(new Error('This ticket has already been checked in'));

    render(
      <MemoryRouter initialEntries={['/admin/check-in']}>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Ticket QR Check-In')).toBeInTheDocument();
    });

    const input = screen.getByLabelText(/qr ticket token/i);
    fireEvent.change(input, { target: { value: 'valid_raw_token_123456' } });
    fireEvent.click(screen.getByRole('button', { name: /verify & check in/i }));

    await waitFor(() => {
      expect(verifySpy).toHaveBeenCalledWith('valid_raw_token_123456');
      expect(screen.getByText('Admission Approved')).toBeInTheDocument();
      expect(screen.getByText('TKT-2027-VALID01')).toBeInTheDocument();
    });

    // Second submission shows rejection
    fireEvent.change(input, { target: { value: 'valid_raw_token_123456' } });
    fireEvent.click(screen.getByRole('button', { name: /verify & check in/i }));

    await waitFor(() => {
      expect(screen.getByText('Admission Rejected')).toBeInTheDocument();
      expect(screen.getByText('This ticket has already been checked in')).toBeInTheDocument();
    });
  });
});
