import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, X } from 'lucide-react';
import type { EventMutationPayload } from '../../services/event.service';
import type { EventItem } from '../../types/models';
import { getApiErrorMessage } from '../../utils/error';

interface EventFormModalProps {
  isOpen: boolean;
  initialEvent: EventItem | null;
  onClose: () => void;
  onSave: (payload: EventMutationPayload, eventId?: string) => Promise<void>;
}

function toDatetimeLocalValue(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function EventFormModal({ isOpen, initialEvent, onClose, onSave }: EventFormModalProps) {
  const [eventName, setEventName] = useState('');
  const [description, setDescription] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [venue, setVenue] = useState('');
  const [city, setCity] = useState('');
  const [category, setCategory] = useState('Conference');
  const [price, setPrice] = useState('0');
  const [capacity, setCapacity] = useState('100');
  const [imageUrl, setImageUrl] = useState('');
  const [status, setStatus] = useState<'DRAFT' | 'PUBLISHED'>('PUBLISHED');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (initialEvent) {
      setEventName(initialEvent.eventName);
      setDescription(initialEvent.description);
      setEventDate(toDatetimeLocalValue(initialEvent.eventDate));
      setEndDate(toDatetimeLocalValue(initialEvent.endDate));
      setVenue(initialEvent.venue);
      setCity(initialEvent.city);
      setCategory(initialEvent.category);
      setPrice(String(initialEvent.price));
      setCapacity(String(initialEvent.capacity));
      setImageUrl(initialEvent.imageUrl ?? '');
      setStatus(initialEvent.status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED');
    } else {
      setEventName('');
      setDescription('');
      setEventDate('');
      setEndDate('');
      setVenue('');
      setCity('');
      setCategory('Conference');
      setPrice('0');
      setCapacity('100');
      setImageUrl('');
      setStatus('PUBLISHED');
    }
  }, [isOpen, initialEvent]);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (eventName.trim().length < 3) {
      setError('Event name must be at least 3 characters.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Description must be at least 10 characters.');
      return;
    }
    if (!eventDate) {
      setError('Event start date is required.');
      return;
    }
    const start = new Date(eventDate);
    if (Number.isNaN(start.getTime())) {
      setError('Please enter a valid event start date.');
      return;
    }
    let endIso: string | null = null;
    if (endDate) {
      const end = new Date(endDate);
      if (Number.isNaN(end.getTime()) || end < start) {
        setError('End date must be on or after the start date.');
        return;
      }
      endIso = end.toISOString();
    }

    const numericPrice = Number(price);
    const numericCapacity = Number(capacity);
    if (Number.isNaN(numericPrice) || numericPrice < 0) {
      setError('Price cannot be negative.');
      return;
    }
    if (!Number.isInteger(numericCapacity) || numericCapacity < 1) {
      setError('Capacity must be a positive whole number.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: EventMutationPayload = {
        eventName: eventName.trim(),
        description: description.trim(),
        eventDate: start.toISOString(),
        endDate: endIso,
        venue: venue.trim(),
        city: city.trim(),
        category: category.trim(),
        price: numericPrice,
        capacity: numericCapacity,
        imageUrl: imageUrl.trim() ? imageUrl.trim() : null,
        ...(initialEvent ? {} : { status }),
      };
      await onSave(payload, initialEvent?.id);
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to save event.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-navy-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-form-modal-title"
    >
      <div className="my-8 w-full max-w-2xl rounded-2xl border border-surface-border bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-surface-border pb-4">
          <h2 id="event-form-modal-title" className="text-lg font-bold text-navy-900">
            {initialEvent ? 'Edit Event' : 'Create New Event'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close event form"
            className="rounded-lg p-1 text-navy-600 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error ? (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
          >
            {error}
          </div>
        ) : null}

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="event-name" className="block text-xs font-semibold text-navy-800">
                Event Name
              </label>
              <input
                id="event-name"
                type="text"
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-surface-border px-3 py-2 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="event-description"
                className="block text-xs font-semibold text-navy-800"
              >
                Description
              </label>
              <textarea
                id="event-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-surface-border px-3 py-2 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>

            <div>
              <label htmlFor="event-date" className="block text-xs font-semibold text-navy-800">
                Start Date &amp; Time
              </label>
              <input
                id="event-date"
                type="datetime-local"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-surface-border px-3 py-2 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>

            <div>
              <label htmlFor="event-end-date" className="block text-xs font-semibold text-navy-800">
                End Date &amp; Time (optional)
              </label>
              <input
                id="event-end-date"
                type="datetime-local"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-surface-border px-3 py-2 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>

            <div>
              <label htmlFor="event-venue" className="block text-xs font-semibold text-navy-800">
                Venue
              </label>
              <input
                id="event-venue"
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-surface-border px-3 py-2 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>

            <div>
              <label htmlFor="event-city" className="block text-xs font-semibold text-navy-800">
                City
              </label>
              <input
                id="event-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-surface-border px-3 py-2 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>

            <div>
              <label htmlFor="event-category" className="block text-xs font-semibold text-navy-800">
                Category
              </label>
              <input
                id="event-category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-surface-border px-3 py-2 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>

            <div>
              <label htmlFor="event-price" className="block text-xs font-semibold text-navy-800">
                Ticket Price (USD)
              </label>
              <input
                id="event-price"
                type="number"
                step="0.01"
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-surface-border px-3 py-2 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>

            <div>
              <label htmlFor="event-capacity" className="block text-xs font-semibold text-navy-800">
                Total Capacity
              </label>
              <input
                id="event-capacity"
                type="number"
                min="1"
                step="1"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-surface-border px-3 py-2 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>

            {!initialEvent ? (
              <div>
                <label htmlFor="event-status" className="block text-xs font-semibold text-navy-800">
                  Initial Status
                </label>
                <select
                  id="event-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'DRAFT' | 'PUBLISHED')}
                  className="mt-1 w-full rounded-lg border border-surface-border bg-white px-3 py-2 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                >
                  <option value="PUBLISHED">Published</option>
                  <option value="DRAFT">Draft</option>
                </select>
              </div>
            ) : null}

            <div className="sm:col-span-2">
              <label htmlFor="event-image-url" className="block text-xs font-semibold text-navy-800">
                Banner Image URL (optional)
              </label>
              <input
                id="event-image-url"
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://example.com/banner.jpg"
                className="mt-1 w-full rounded-lg border border-surface-border px-3 py-2 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-surface-border pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-surface-border px-4 py-2 text-sm font-semibold text-navy-800 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {initialEvent ? 'Save Changes' : 'Create Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
