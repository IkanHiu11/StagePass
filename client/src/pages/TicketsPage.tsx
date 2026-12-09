import { useCallback, useEffect, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, MapPin, QrCode, Ticket as TicketIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingState } from '../components/common/LoadingState';
import { StatusBadge } from '../components/common/StatusBadge';
import { SearchBar } from '../components/events/SearchBar';
import { fetchMyTickets } from '../services/ticket.service';
import type { ApiPaginationMeta } from '../types/api';
import type { Ticket, TicketStatus } from '../types/models';
import { getApiErrorMessage } from '../utils/error';
import { formatEventDate, getTicketStatusBadge } from '../utils/format';

export function TicketsPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [meta, setMeta] = useState<ApiPaginationMeta>({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 1,
  });

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TicketStatus | ''>('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchMyTickets({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        page,
        limit: 12,
      });
      setTickets(response.tickets);
      setMeta(response.meta);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load your e-tickets.'));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page]);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-brand-100 bg-white p-6 shadow-card">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-navy-900">My E-Tickets</h1>
            <p className="mt-1 text-sm text-navy-600">
              Access verified QR e-tickets for your upcoming events.
            </p>
          </div>
          <Link
            to="/transactions"
            className="inline-flex items-center justify-center rounded-lg border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-100"
          >
            View My Bookings
          </Link>
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <SearchBar
              value={search}
              onChange={(val) => {
                setSearch(val);
                setPage(1);
              }}
              placeholder="Search by ticket code or event name..."
              ariaLabel="Search tickets"
            />
          </div>
          <select
            aria-label="Filter tickets by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as TicketStatus | '');
              setPage(1);
            }}
            className="rounded-lg border border-surface-border bg-white px-3 py-2.5 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100 sm:w-48"
          >
            <option value="">All Statuses</option>
            <option value="VALID">Valid</option>
            <option value="USED">Checked In</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading your e-tickets..." />
      ) : error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-white p-6 text-sm text-rose-700 shadow-card"
        >
          {error}
        </div>
      ) : tickets.length === 0 ? (
        <EmptyState
          title="No e-tickets yet"
          description="E-tickets are issued automatically once your payment is verified by an administrator."
          action={
            <Link
              to="/events"
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Browse Events
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {tickets.map((ticket) => {
              const badge = getTicketStatusBadge(ticket.status);
              return (
                <article
                  key={ticket.id}
                  className="flex flex-col justify-between rounded-2xl border border-surface-border bg-white p-5 shadow-card transition-shadow hover:shadow-card-hover"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-brand-700">
                        <TicketIcon className="h-3.5 w-3.5" />
                        {ticket.ticketCode}
                      </span>
                      <StatusBadge label={badge.label} tone={badge.tone} />
                    </div>

                    <h2 className="mt-3 text-base font-bold text-navy-900">
                      {ticket.event?.eventName ?? 'StagePass Event'}
                    </h2>

                    {ticket.event ? (
                      <div className="mt-3 space-y-1.5 text-xs text-navy-600">
                        <p className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-brand-600" />
                          {formatEventDate(ticket.event.eventDate)}
                        </p>
                        <p className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-brand-600" />
                          {ticket.event.venue}, {ticket.event.city}
                        </p>
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-5 border-t border-surface-border pt-4">
                    <Link
                      to={`/tickets/${ticket.id}`}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-brand-700"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      View E-Ticket
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>

          {meta.totalPages > 1 ? (
            <div className="flex items-center justify-between rounded-xl border border-surface-border bg-white px-4 py-3 shadow-card">
              <p className="text-xs font-medium text-navy-600">
                Page {meta.page} of {meta.totalPages}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={meta.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-surface-border px-3 py-1.5 text-xs font-semibold text-navy-800 hover:bg-slate-50 disabled:opacity-50"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={meta.page >= meta.totalPages}
                  onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-surface-border px-3 py-1.5 text-xs font-semibold text-navy-800 hover:bg-slate-50 disabled:opacity-50"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
