import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import * as authService from '../src/services/auth.service';
import * as eventService from '../src/services/event.service';
import * as healthService from '../src/services/health.service';
import * as transactionService from '../src/services/transaction.service';
import type { EventItem, Transaction } from '../src/types/models';

const SAMPLE_EVENT: EventItem = {
  id: '22222222-2222-4222-8222-222222222201',
  eventName: 'StagePass Live Summit',
  description: 'Flagship live conference.',
  eventDate: '2027-08-15T10:00:00.000Z',
  endDate: null,
  venue: 'Main Arena',
  city: 'Seattle',
  category: 'Conference',
  price: '120.00',
  capacity: 100,
  availableTickets: 10,
  imageUrl: null,
  status: 'PUBLISHED',
  createdAt: '2026-12-09T10:00:00.000Z',
  updatedAt: '2026-12-09T10:00:00.000Z',
};

const SAMPLE_TRANSACTION: Transaction = {
  id: '33333333-3333-4333-8333-333333333301',
  transactionCode: 'SP-2027-ABCD1234',
  userId: 'user-1',
  eventId: SAMPLE_EVENT.id,
  quantity: 2,
  unitPrice: '120.00',
  totalAmount: '240.00',
  status: 'PENDING_PAYMENT',
  paymentMethod: null,
  paymentProof: null,
  attendeeName: 'Alex Morgan',
  attendeeEmail: 'alex@stagepass.io',
  attendeePhone: null,
  rejectionReason: null,
  bookedAt: '2027-02-01T10:00:00.000Z',
  paymentSubmittedAt: null,
  verifiedAt: null,
  createdAt: '2027-02-01T10:00:00.000Z',
  updatedAt: '2027-02-01T10:00:00.000Z',
  event: SAMPLE_EVENT,
  user: {
    id: 'user-1',
    name: 'Alex Morgan',
    email: 'alex@stagepass.io',
    role: 'USER',
  },
};

describe('StagePass Phase 4 Booking & Transaction Management Frontend', () => {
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

  it('renders booking controls, updates summary with quantity, prevents duplicate submit, and confirms booking', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
      id: 'user-1',
      name: 'Alex Morgan',
      email: 'alex@stagepass.io',
      role: 'USER',
      createdAt: '2026-12-09T10:00:00.000Z',
      updatedAt: '2026-12-09T10:00:00.000Z',
    });
    vi.spyOn(eventService, 'fetchEventById').mockResolvedValue(SAMPLE_EVENT);

    let resolveBooking: (value: Transaction) => void;
    const bookingPromise = new Promise<Transaction>((resolve) => {
      resolveBooking = resolve;
    });
    const createBookingSpy = vi
      .spyOn(transactionService, 'createBooking')
      .mockReturnValueOnce(bookingPromise);

    render(
      <MemoryRouter initialEntries={[`/events/${SAMPLE_EVENT.id}`]}>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Booking Summary')).toBeInTheDocument();
      expect(screen.getByLabelText(/attendee name/i)).toHaveValue('Alex Morgan');
    });

    // Increase quantity to 2
    fireEvent.click(screen.getByRole('button', { name: /increase ticket quantity/i }));
    expect(screen.getAllByText('$240.00').length).toBeGreaterThanOrEqual(1);

    const submitBtn = screen.getByRole('button', { name: /confirm booking/i });
    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn); // Duplicate click while submitting

    expect(createBookingSpy).toHaveBeenCalledTimes(1);

    resolveBooking!(SAMPLE_TRANSACTION);

    await waitFor(() => {
      expect(screen.getByText('Booking Reserved!')).toBeInTheDocument();
      expect(screen.getByText('SP-2027-ABCD1234')).toBeInTheDocument();
    });
  });

  it('displays API errors when booking fails', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
      id: 'user-1',
      name: 'Alex Morgan',
      email: 'alex@stagepass.io',
      role: 'USER',
      createdAt: '2026-12-09T10:00:00.000Z',
      updatedAt: '2026-12-09T10:00:00.000Z',
    });
    vi.spyOn(eventService, 'fetchEventById').mockResolvedValue(SAMPLE_EVENT);
    vi.spyOn(transactionService, 'createBooking').mockRejectedValueOnce(
      new Error('Insufficient ticket inventory'),
    );

    render(
      <MemoryRouter initialEntries={[`/events/${SAMPLE_EVENT.id}`]}>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /confirm booking/i })).toBeInTheDocument();
      expect(screen.getByLabelText(/attendee name/i)).toHaveValue('Alex Morgan');
    });

    fireEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Insufficient ticket inventory');
    });
  });

  it('renders transaction history, supports status filters, cancellation modal, and detail navigation', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
      id: 'user-1',
      name: 'Alex Morgan',
      email: 'alex@stagepass.io',
      role: 'USER',
      createdAt: '2026-12-09T10:00:00.000Z',
      updatedAt: '2026-12-09T10:00:00.000Z',
    });
    const fetchMySpy = vi.spyOn(transactionService, 'fetchMyTransactions').mockResolvedValue({
      transactions: [SAMPLE_TRANSACTION],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    const cancelSpy = vi
      .spyOn(transactionService, 'cancelBooking')
      .mockResolvedValue({ ...SAMPLE_TRANSACTION, status: 'CANCELLED' });
    const fetchDetailSpy = vi
      .spyOn(transactionService, 'fetchMyTransactionById')
      .mockResolvedValue(SAMPLE_TRANSACTION);

    render(
      <MemoryRouter initialEntries={['/transactions']}>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('SP-2027-ABCD1234')).toBeInTheDocument();
    });

    // Status filter works
    fireEvent.click(screen.getByRole('button', { name: 'Verified' }));
    await waitFor(() => {
      expect(fetchMySpy).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'VERIFIED', page: 1 }),
      );
    });

    // Cancel confirmation modal works
    fireEvent.click(screen.getByRole('button', { name: 'Cancel SP-2027-ABCD1234' }));
    expect(screen.getByText(/are you sure you want to cancel booking/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel Booking' }));

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith(SAMPLE_TRANSACTION.id);
    });

    // Detail navigation works
    fireEvent.click(screen.getByRole('link', { name: 'View SP-2027-ABCD1234' }));
    await waitFor(() => {
      expect(fetchDetailSpy).toHaveBeenCalledWith(SAMPLE_TRANSACTION.id);
      expect(screen.getByText('Attendee Information')).toBeInTheDocument();
    });
  });

  it('restricts /admin/transactions to ADMIN and renders transactions for ADMIN', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockResolvedValueOnce({
      id: 'user-1',
      name: 'Alex Morgan',
      email: 'alex@stagepass.io',
      role: 'USER',
      createdAt: '2026-12-09T10:00:00.000Z',
      updatedAt: '2026-12-09T10:00:00.000Z',
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/admin/transactions']}>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Access Denied')).toBeInTheDocument();
    });
    unmount();

    vi.spyOn(authService, 'getCurrentUser').mockResolvedValueOnce({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@stagepass.io',
      role: 'ADMIN',
      createdAt: '2026-12-09T10:00:00.000Z',
      updatedAt: '2026-12-09T10:00:00.000Z',
    });
    vi.spyOn(eventService, 'fetchEvents').mockResolvedValue({
      events: [SAMPLE_EVENT],
      meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
    });
    vi.spyOn(transactionService, 'fetchAdminTransactions').mockResolvedValue({
      transactions: [SAMPLE_TRANSACTION],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    render(
      <MemoryRouter initialEntries={['/admin/transactions']}>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Transaction Management')).toBeInTheDocument();
      expect(screen.getByText('SP-2027-ABCD1234')).toBeInTheDocument();
    });
  });
});
