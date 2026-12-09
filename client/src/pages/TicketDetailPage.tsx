import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { LoadingState } from '../components/common/LoadingState';
import { QRCodeCard } from '../components/tickets/QRCodeCard';
import { fetchMyTicketById } from '../services/ticket.service';
import type { Ticket } from '../types/models';
import { getApiErrorMessage } from '../utils/error';

export function TicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTicket = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMyTicketById(id);
      setTicket(data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load e-ticket.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadTicket();
  }, [loadTicket]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <LoadingState label="Loading your e-ticket..." />
      </div>
    );
  }

  if (error || !ticket) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 sm:px-6">
        <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-card">
          <h1 className="text-xl font-bold text-navy-900">E-Ticket Unavailable</h1>
          <p className="mt-2 text-sm text-rose-700">{error ?? 'Ticket not found.'}</p>
          <Link
            to="/tickets"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to My Tickets
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
      <Link
        to="/tickets"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700 print:hidden"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to My Tickets
      </Link>

      <QRCodeCard ticket={ticket} />
    </div>
  );
}
