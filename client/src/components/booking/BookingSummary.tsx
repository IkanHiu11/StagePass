import type { EventItem } from '../../types/models';
import { formatCurrency, formatEventDate } from '../../utils/format';

interface BookingSummaryProps {
  event: EventItem;
  quantity: number;
}

export function BookingSummary({ event, quantity }: BookingSummaryProps) {
  const unitPrice = Number(event.price) || 0;
  const estimatedTotal = unitPrice * quantity;

  return (
    <div className="space-y-3 rounded-xl border border-surface-border bg-white p-4">
      <h3 className="text-xs font-bold uppercase tracking-wider text-navy-600">
        Booking Summary
      </h3>

      <div className="space-y-1 text-xs text-navy-600">
        <p className="font-semibold text-navy-900">{event.eventName}</p>
        <p>{formatEventDate(event.eventDate)}</p>
        <p>
          {event.venue}, {event.city}
        </p>
      </div>

      <div className="space-y-1.5 border-t border-surface-border pt-3 text-sm">
        <div className="flex items-center justify-between text-navy-600">
          <span>
            {quantity} × {formatCurrency(unitPrice)}
          </span>
          <span className="font-medium text-navy-900">{formatCurrency(estimatedTotal)}</span>
        </div>
        <div className="flex items-center justify-between border-t border-surface-border pt-2 font-bold text-navy-900">
          <span>Total Amount</span>
          <span className="text-base text-brand-700">{formatCurrency(estimatedTotal)}</span>
        </div>
      </div>
    </div>
  );
}
