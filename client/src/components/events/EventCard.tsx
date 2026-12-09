import { Calendar, MapPin, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { EventItem } from '../../types/models';
import { formatCurrency, formatEventDate, getAvailabilityBadge } from '../../utils/format';
import { StatusBadge } from '../common/StatusBadge';

interface EventCardProps {
  event: EventItem;
}

export function EventCard({ event }: EventCardProps) {
  const availability = getAvailabilityBadge(event.availableTickets, event.capacity);

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-surface-border bg-white shadow-card transition-shadow hover:shadow-card-hover">
      <div className="relative h-44 w-full bg-brand-50">
        {event.imageUrl ? (
          <img
            src={event.imageUrl}
            alt={event.eventName}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-50 to-brand-100 text-brand-600">
            <Ticket className="h-10 w-10" />
          </div>
        )}
        <div className="absolute left-3 top-3">
          <StatusBadge label={event.category} tone="info" />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 text-base font-bold text-navy-900">{event.eventName}</h3>
        </div>

        <p className="mt-2 line-clamp-2 text-sm text-navy-600">{event.description}</p>

        <div className="mt-4 space-y-1.5 text-xs text-navy-600">
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-brand-600" />
            <span>{formatEventDate(event.eventDate)}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-brand-600" />
            <span className="truncate">
              {event.venue}, {event.city}
            </span>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-surface-border pt-4">
          <div>
            <p className="text-base font-bold text-navy-900">{formatCurrency(event.price)}</p>
            <div className="mt-1">
              <StatusBadge label={availability.label} tone={availability.tone} />
            </div>
          </div>

          <Link
            to={`/events/${event.id}`}
            className="rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-brand-700"
          >
            View Details
          </Link>
        </div>
      </div>
    </article>
  );
}
