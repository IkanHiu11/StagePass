import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import * as authService from '../src/services/auth.service';
import * as eventService from '../src/services/event.service';
import * as healthService from '../src/services/health.service';
import type { EventItem } from '../src/types/models';

const SAMPLE_EVENTS: EventItem[] = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    eventName: 'StagePass Tech Summit',
    description: 'Full-day engineering and live production conference.',
    eventDate: '2027-04-10T09:00:00.000Z',
    endDate: '2027-04-10T17:00:00.000Z',
    venue: 'Convention Center',
    city: 'Seattle',
    category: 'Technology',
    price: '150.00',
    capacity: 100,
    availableTickets: 90,
    imageUrl: null,
    status: 'PUBLISHED',
    createdAt: '2026-12-09T10:00:00.000Z',
    updatedAt: '2026-12-09T10:00:00.000Z',
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    eventName: 'Neon Jazz Night',
    description: 'Live downtown jazz showcase.',
    eventDate: '2027-05-12T20:00:00.000Z',
    endDate: null,
    venue: 'Blue Note Hall',
    city: 'Austin',
    category: 'Music',
    price: '45.00',
    capacity: 200,
    availableTickets: 4,
    imageUrl: null,
    status: 'PUBLISHED',
    createdAt: '2026-12-09T10:00:00.000Z',
    updatedAt: '2026-12-09T10:00:00.000Z',
  },
];

describe('StagePass Phase 3 Frontend Events & Admin Event Management', () => {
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

  it('renders events page with event cards, supports search/category filters, and navigates to details', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockRejectedValue(new Error('Unauthorized'));
    const fetchEventsSpy = vi.spyOn(eventService, 'fetchEvents').mockResolvedValue({
      events: SAMPLE_EVENTS,
      meta: { page: 1, limit: 9, total: 2, totalPages: 1 },
    });
    const fetchByIdSpy = vi
      .spyOn(eventService, 'fetchEventById')
      .mockResolvedValue(SAMPLE_EVENTS[0]);

    render(
      <MemoryRouter initialEntries={['/events']}>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('StagePass Tech Summit')).toBeInTheDocument();
      expect(screen.getByText('Neon Jazz Night')).toBeInTheDocument();
    });
    expect(screen.getByText('Only 4 left')).toBeInTheDocument();

    // Search works
    fireEvent.change(screen.getByLabelText('Search events'), { target: { value: 'Summit' } });
    await waitFor(() => {
      expect(fetchEventsSpy).toHaveBeenCalledWith(
        expect.objectContaining({ search: 'Summit', page: 1 }),
      );
    });

    // Category filter works
    fireEvent.change(screen.getByLabelText('Filter by category'), {
      target: { value: 'Music' },
    });
    await waitFor(() => {
      expect(fetchEventsSpy).toHaveBeenCalledWith(
        expect.objectContaining({ category: 'Music', page: 1 }),
      );
    });

    // Event detail navigation works
    const viewLinks = screen.getAllByRole('link', { name: /view details/i });
    fireEvent.click(viewLinks[0]);

    await waitFor(() => {
      expect(fetchByIdSpy).toHaveBeenCalledWith(SAMPLE_EVENTS[0].id);
      expect(screen.getByText('About This Event')).toBeInTheDocument();
      expect(screen.getByText('Convention Center')).toBeInTheDocument();
    });
  });

  it('allows ADMIN to create, edit, and delete events via confirmation modal', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@stagepass.io',
      role: 'ADMIN',
      createdAt: '2026-12-09T10:00:00.000Z',
      updatedAt: '2026-12-09T10:00:00.000Z',
    });

    vi.spyOn(eventService, 'fetchEvents').mockResolvedValue({
      events: SAMPLE_EVENTS,
      meta: { page: 1, limit: 50, total: 2, totalPages: 1 },
    });
    const createSpy = vi.spyOn(eventService, 'createEvent').mockResolvedValue(SAMPLE_EVENTS[0]);
    const updateSpy = vi.spyOn(eventService, 'updateEvent').mockResolvedValue(SAMPLE_EVENTS[0]);
    const deleteSpy = vi.spyOn(eventService, 'deleteEvent').mockResolvedValue();

    render(
      <MemoryRouter initialEntries={['/admin/events']}>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Event Management')).toBeInTheDocument();
      expect(screen.getByText('StagePass Tech Summit')).toBeInTheDocument();
    });

    // Create event
    fireEvent.click(screen.getByRole('button', { name: /create event/i }));
    fireEvent.change(screen.getByLabelText('Event Name'), { target: { value: 'New Gala Event' } });
    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'An exciting annual celebration event.' },
    });
    fireEvent.change(screen.getByLabelText(/start date & time/i), {
      target: { value: '2027-08-01T18:00' },
    });
    fireEvent.change(screen.getByLabelText('Venue'), { target: { value: 'Grand Hall' } });
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Denver' } });
    fireEvent.change(screen.getByLabelText('Ticket Price (USD)'), { target: { value: '50' } });
    fireEvent.change(screen.getByLabelText('Total Capacity'), { target: { value: '150' } });

    const submitButtons = screen.getAllByRole('button', { name: /create event/i });
    fireEvent.click(submitButtons[submitButtons.length - 1]);

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          eventName: 'New Gala Event',
          city: 'Denver',
          price: 50,
          capacity: 150,
        }),
      );
    });

    // Edit event
    fireEvent.click(screen.getByRole('button', { name: 'Edit StagePass Tech Summit' }));
    fireEvent.change(screen.getByLabelText('Event Name'), {
      target: { value: 'Updated Tech Summit' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        SAMPLE_EVENTS[0].id,
        expect.objectContaining({ eventName: 'Updated Tech Summit' }),
      );
    });

    // Delete event with confirmation
    fireEvent.click(screen.getByRole('button', { name: 'Delete Neon Jazz Night' }));
    expect(screen.getByText(/are you sure you want to permanently delete/i)).toBeInTheDocument();

    const confirmDeleteBtns = screen.getAllByRole('button', { name: /delete event/i });
    fireEvent.click(confirmDeleteBtns[confirmDeleteBtns.length - 1]);

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith(SAMPLE_EVENTS[1].id);
    });
  });

  it('prevents USER role from accessing /admin/events', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
      id: 'user-1',
      name: 'Alex Morgan',
      email: 'alex@stagepass.io',
      role: 'USER',
      createdAt: '2026-12-09T10:00:00.000Z',
      updatedAt: '2026-12-09T10:00:00.000Z',
    });

    render(
      <MemoryRouter initialEntries={['/admin/events']}>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Access Denied')).toBeInTheDocument();
    });
  });
});
