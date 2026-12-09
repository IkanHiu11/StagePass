import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Calendar, Loader2, LogIn, MapPin, Ticket, Users } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { BookingSummary } from '../components/booking/BookingSummary';
import { TicketSelector } from '../components/booking/TicketSelector';
import { LoadingState } from '../components/common/LoadingState';
import { StatusBadge } from '../components/common/StatusBadge';
import { useAuth } from '../contexts/AuthContext';
import { fetchEventById } from '../services/event.service';
import { createBooking } from '../services/transaction.service';
import type { EventItem } from '../types/models';
import { getApiErrorMessage } from '../utils/error';
import { formatCurrency, formatEventDateTime, getAvailabilityBadge } from '../utils/format';

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated } = useAuth();

  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [quantity, setQuantity] = useState(1);
  const [attendeeName, setAttendeeName] = useState('');
  const [attendeeEmail, setAttendeeEmail] = useState('');
  const [attendeePhone, setAttendeePhone] = useState('');
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const idempotencyKeyRef = useRef<string>(
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`,
  );

  useEffect(() => {
    if (user) {
      setAttendeeName((prev) => prev || user.name);
      setAttendeeEmail((prev) => prev || user.email);
    }
  }, [user]);

  const loadEvent = useCallback(async () => {
    if (!id) {
      setError('Missing event identifier.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await fetchEventById(id);
      setEvent(data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load event details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadEvent();
  }, [loadEvent]);

  const handleBookTickets = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!event || submitting) return;
    setBookingError(null);

    if (event.availableTickets <= 0) {
      setBookingError('This event is sold out.');
      return;
    }
    if (quantity < 1 || quantity > event.availableTickets) {
      setBookingError('Selected ticket quantity is unavailable.');
      return;
    }
    if (attendeeName.trim().length < 2) {
      setBookingError('Please enter the attendee full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(attendeeEmail.trim())) {
      setBookingError('Please enter a valid attendee email address.');
      return;
    }

    setSubmitting(true);
    try {
      const transaction = await createBooking(
        {
          eventId: event.id,
          quantity,
          attendeeName: attendeeName.trim(),
          attendeeEmail: attendeeEmail.trim(),
          attendeePhone: attendeePhone.trim() || null,
        },
        idempotencyKeyRef.current,
      );
      navigate(`/bookings/${transaction.id}/confirmation`, {
        state: { transaction },
      });
    } catch (err) {
      setBookingError(getApiErrorMessage(err, 'Unable to complete booking. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <LoadingState label="Loading event details..." />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-card">
          <h1 className="text-xl font-bold text-navy-900">Event Unavailable</h1>
          <p className="mt-2 text-sm text-rose-700">{error ?? 'Event not found.'}</p>
          <Link
            to="/events"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Events
          </Link>
        </div>
      </div>
    );
  }

  const availability = getAvailabilityBadge(event.availableTickets, event.capacity);
  const isSoldOut = event.availableTickets <= 0;
  const isBookable = event.status === 'PUBLISHED' && !isSoldOut;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
      <Link
        to="/events"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Events
      </Link>

      <div className="overflow-hidden rounded-2xl border border-surface-border bg-white shadow-card">
        <div className="relative h-64 w-full bg-brand-50 sm:h-80">
          {event.imageUrl ? (
            <img
              src={event.imageUrl}
              alt={event.eventName}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-50 to-brand-100 text-brand-600">
              <Ticket className="h-14 w-14" />
            </div>
          )}
        </div>

        <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-3">
          <div className="space-y-5 lg:col-span-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label={event.category} tone="info" />
              <StatusBadge label={availability.label} tone={availability.tone} />
            </div>

            <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">{event.eventName}</h1>

            <div className="grid gap-3 rounded-xl border border-surface-border bg-surface-page p-4 sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-navy-600">
                    Starts
                  </p>
                  <p className="text-sm font-medium text-navy-900">
                    {formatEventDateTime(event.eventDate)}
                  </p>
                  {event.endDate ? (
                    <p className="mt-0.5 text-xs text-navy-600">
                      Ends {formatEventDateTime(event.endDate)}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-navy-600">
                    Location
                  </p>
                  <p className="text-sm font-medium text-navy-900">{event.venue}</p>
                  <p className="text-xs text-navy-600">{event.city}</p>
                </div>
              </div>
            </div>

            <div>
              <h2 className="text-base font-bold text-navy-900">About This Event</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-navy-700">
                {event.description}
              </p>
            </div>
          </div>

          <aside className="space-y-4 rounded-xl border border-brand-100 bg-surface-page p-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-600">
                Ticket Price
              </p>
              <p className="mt-1 text-3xl font-bold text-navy-900">
                {formatCurrency(event.price)}
              </p>
            </div>

            <div className="space-y-2 border-t border-surface-border pt-3 text-sm text-navy-700">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-navy-600">
                  <Users className="h-4 w-4 text-brand-600" />
                  Total Capacity
                </span>
                <span className="font-semibold text-navy-900">{event.capacity}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-navy-600">
                  <Ticket className="h-4 w-4 text-brand-600" />
                  Available
                </span>
                <span className="font-semibold text-navy-900">{event.availableTickets}</span>
              </div>
            </div>

            {!isAuthenticated ? (
              <div className="space-y-3 border-t border-surface-border pt-4">
                <p className="text-xs text-navy-600">
                  Sign in to reserve tickets and manage your bookings.
                </p>
                <Link
                  to="/login"
                  state={{ from: location }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
                >
                  <LogIn className="h-4 w-4" />
                  Sign In to Book
                </Link>
              </div>
            ) : !isBookable ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-700">
                {isSoldOut
                  ? 'Tickets for this event are currently sold out.'
                  : 'This event is not currently open for booking.'}
              </div>
            ) : (
              <form
                onSubmit={(e) => void handleBookTickets(e)}
                noValidate
                className="space-y-4 border-t border-surface-border pt-4"
              >
                <TicketSelector
                  quantity={quantity}
                  maxQuantity={event.availableTickets}
                  disabled={submitting}
                  onChange={setQuantity}
                />

                <div className="space-y-2.5">
                  <div>
                    <label
                      htmlFor="attendee-name"
                      className="block text-xs font-semibold text-navy-800"
                    >
                      Attendee Name
                    </label>
                    <input
                      id="attendee-name"
                      type="text"
                      value={attendeeName}
                      onChange={(e) => setAttendeeName(e.target.value)}
                      required
                      className="mt-1 w-full rounded-lg border border-surface-border bg-white px-3 py-2 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="attendee-email"
                      className="block text-xs font-semibold text-navy-800"
                    >
                      Attendee Email
                    </label>
                    <input
                      id="attendee-email"
                      type="email"
                      value={attendeeEmail}
                      onChange={(e) => setAttendeeEmail(e.target.value)}
                      required
                      className="mt-1 w-full rounded-lg border border-surface-border bg-white px-3 py-2 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="attendee-phone"
                      className="block text-xs font-semibold text-navy-800"
                    >
                      Phone Number (optional)
                    </label>
                    <input
                      id="attendee-phone"
                      type="tel"
                      value={attendeePhone}
                      onChange={(e) => setAttendeePhone(e.target.value)}
                      placeholder="+1-555-0100"
                      className="mt-1 w-full rounded-lg border border-surface-border bg-white px-3 py-2 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                    />
                  </div>
                </div>

                <BookingSummary event={event} quantity={quantity} />

                {bookingError ? (
                  <div
                    role="alert"
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700"
                  >
                    {bookingError}
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Reserving Tickets...
                    </>
                  ) : (
                    <>
                      <Ticket className="h-4 w-4" />
                      Confirm Booking
                    </>
                  )}
                </button>
              </form>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
