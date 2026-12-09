import { useCallback, useEffect, useState } from 'react';
import { Ban, Edit3, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import { ConfirmationModal } from '../components/common/ConfirmationModal';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingState } from '../components/common/LoadingState';
import { StatusBadge } from '../components/common/StatusBadge';
import { EventFormModal } from '../components/events/EventFormModal';
import { SearchBar } from '../components/events/SearchBar';
import {
  createEvent,
  deleteEvent,
  fetchEvents,
  updateEvent,
  updateEventStatus,
  type EventMutationPayload,
} from '../services/event.service';
import type { EventItem, EventStatus } from '../types/models';
import { getApiErrorMessage } from '../utils/error';
import { formatCurrency, formatEventDate } from '../utils/format';

function getStatusTone(status: EventStatus) {
  switch (status) {
    case 'PUBLISHED':
      return 'success' as const;
    case 'DRAFT':
      return 'warning' as const;
    case 'CANCELLED':
      return 'danger' as const;
    case 'COMPLETED':
      return 'neutral' as const;
  }
}

export function AdminEventsPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<EventStatus | ''>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);

  const [pendingDelete, setPendingDelete] = useState<EventItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchEvents({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        sortBy: 'eventDate',
        sortOrder: 'asc',
        limit: 50,
      });
      setEvents(response.events);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load events.'));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const handleSaveEvent = async (payload: EventMutationPayload, eventId?: string) => {
    setActionError(null);
    if (eventId) {
      await updateEvent(eventId, payload);
    } else {
      await createEvent(payload);
    }
    await loadEvents();
  };

  const handleStatusChange = async (event: EventItem, nextStatus: EventStatus) => {
    setActionError(null);
    try {
      await updateEventStatus(event.id, nextStatus);
      await loadEvents();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to update event status.'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setActionError(null);
    try {
      await deleteEvent(pendingDelete.id);
      setPendingDelete(null);
      await loadEvents();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to delete event.'));
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-brand-100 bg-white p-6 shadow-card sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Event Management</h1>
          <p className="mt-1 text-sm text-navy-600">
            Create, edit, publish, cancel, and monitor ticket capacity across StagePass events.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingEvent(null);
            setFormOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" />
          Create Event
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-surface-border bg-white p-4 shadow-card sm:flex-row">
        <div className="flex-1">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search all events..."
            ariaLabel="Search admin events"
          />
        </div>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as EventStatus | '')}
          className="rounded-lg border border-surface-border bg-white px-3 py-2.5 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100 sm:w-52"
        >
          <option value="">All Statuses</option>
          <option value="PUBLISHED">Published</option>
          <option value="DRAFT">Draft</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="COMPLETED">Completed</option>
        </select>
      </div>

      {actionError ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {actionError}
        </div>
      ) : null}

      {loading ? (
        <LoadingState label="Loading events table..." />
      ) : error ? (
        <div className="rounded-xl border border-rose-200 bg-white p-6 text-sm text-rose-700 shadow-card">
          {error}
        </div>
      ) : events.length === 0 ? (
        <EmptyState
          title="No events found"
          description="Create your first event or adjust your search and status filters."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-surface-border bg-white shadow-card">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-surface-border text-left text-sm">
              <thead className="bg-surface-page text-xs font-semibold uppercase tracking-wider text-navy-600">
                <tr>
                  <th className="px-4 py-3.5">Event</th>
                  <th className="px-4 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Price</th>
                  <th className="px-4 py-3.5">Availability</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {events.map((event) => (
                  <tr key={event.id} className="hover:bg-surface-page/50">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-navy-900">{event.eventName}</p>
                      <p className="text-xs text-navy-600">
                        {event.category} · {event.venue}, {event.city}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs text-navy-700">
                      {formatEventDate(event.eventDate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-medium text-navy-900">
                      {formatCurrency(event.price)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs text-navy-700">
                      <span className="font-semibold text-navy-900">{event.availableTickets}</span>{' '}
                      / {event.capacity}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <StatusBadge label={event.status} tone={getStatusTone(event.status)} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEvent(event);
                            setFormOpen(true);
                          }}
                          title="Edit event"
                          aria-label={`Edit ${event.eventName}`}
                          className="rounded-lg border border-surface-border p-1.5 text-navy-700 hover:bg-slate-100"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>

                        {event.status === 'DRAFT' ? (
                          <button
                            type="button"
                            onClick={() => void handleStatusChange(event, 'PUBLISHED')}
                            title="Publish event"
                            aria-label={`Publish ${event.eventName}`}
                            className="rounded-lg border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                        ) : event.status === 'PUBLISHED' ? (
                          <button
                            type="button"
                            onClick={() => void handleStatusChange(event, 'DRAFT')}
                            title="Unpublish event"
                            aria-label={`Unpublish ${event.eventName}`}
                            className="rounded-lg border border-amber-200 bg-amber-50 p-1.5 text-amber-700 hover:bg-amber-100"
                          >
                            <EyeOff className="h-3.5 w-3.5" />
                          </button>
                        ) : null}

                        {event.status !== 'CANCELLED' && event.status !== 'COMPLETED' ? (
                          <button
                            type="button"
                            onClick={() => void handleStatusChange(event, 'CANCELLED')}
                            title="Cancel event"
                            aria-label={`Cancel ${event.eventName}`}
                            className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                          >
                            <Ban className="h-3.5 w-3.5" />
                          </button>
                        ) : null}

                        <button
                          type="button"
                          onClick={() => setPendingDelete(event)}
                          title="Delete event"
                          aria-label={`Delete ${event.eventName}`}
                          className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <EventFormModal
        isOpen={formOpen}
        initialEvent={editingEvent}
        onClose={() => setFormOpen(false)}
        onSave={handleSaveEvent}
      />

      <ConfirmationModal
        isOpen={Boolean(pendingDelete)}
        title="Delete Event"
        description={
          pendingDelete
            ? `Are you sure you want to permanently delete "${pendingDelete.eventName}"? Events with existing transactions cannot be deleted.`
            : ''
        }
        confirmLabel="Delete Event"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
