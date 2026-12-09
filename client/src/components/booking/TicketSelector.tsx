import { Minus, Plus } from 'lucide-react';

interface TicketSelectorProps {
  quantity: number;
  maxQuantity: number;
  disabled?: boolean;
  onChange: (nextQuantity: number) => void;
}

export function TicketSelector({
  quantity,
  maxQuantity,
  disabled = false,
  onChange,
}: TicketSelectorProps) {
  const effectiveMax = Math.max(0, Math.min(50, maxQuantity));
  const isSoldOut = effectiveMax === 0;

  const decrement = () => {
    if (quantity > 1) {
      onChange(quantity - 1);
    }
  };

  const increment = () => {
    if (quantity < effectiveMax) {
      onChange(quantity + 1);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label htmlFor="ticket-quantity" className="text-xs font-semibold text-navy-800">
          Ticket Quantity
        </label>
        <span className="text-xs text-navy-600">
          {isSoldOut ? 'Sold out' : `Max ${effectiveMax} available`}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={decrement}
          disabled={disabled || isSoldOut || quantity <= 1}
          aria-label="Decrease ticket quantity"
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-surface-border bg-white text-navy-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Minus className="h-4 w-4" />
        </button>

        <input
          id="ticket-quantity"
          type="number"
          min={1}
          max={Math.max(1, effectiveMax)}
          value={isSoldOut ? 0 : quantity}
          disabled={disabled || isSoldOut}
          onChange={(e) => {
            const parsed = Number(e.target.value);
            if (Number.isNaN(parsed)) return;
            onChange(Math.max(1, Math.min(effectiveMax, Math.floor(parsed))));
          }}
          className="h-10 w-20 rounded-lg border border-surface-border bg-white text-center text-sm font-bold text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100 disabled:bg-slate-100"
        />

        <button
          type="button"
          onClick={increment}
          disabled={disabled || isSoldOut || quantity >= effectiveMax}
          aria-label="Increase ticket quantity"
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-surface-border bg-white text-navy-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
