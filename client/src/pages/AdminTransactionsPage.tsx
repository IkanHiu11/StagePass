import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingState } from '../components/common/LoadingState';
import { StatusBadge } from '../components/common/StatusBadge';
import { SearchBar } from '../components/events/SearchBar';
import { fetchEvents } from '../services/event.service';
import { fetchAdminTransactions } from '../services/transaction.service';
import type { ApiPaginationMeta } from '../types/api';
import type { EventItem, Transaction, TransactionStatus } from '../types/models';
import { getApiErrorMessage } from '../utils/error';
import { formatCurrency, formatEventDate, getTransactionStatusBadge } from '../utils/format';

export function AdminTransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [meta, setMeta] = useState<ApiPaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TransactionStatus | ''>('');
  const [eventFilter, setEventFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetchEvents({ limit: 50 })
      .then((res) => setEvents(res.events))
      .catch(() => {
        // Optional filter list; ignore if events load fails independently.
      });
  }, []);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchAdminTransactions({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        eventId: eventFilter || undefined,
        page,
        limit: 10,
      });
      setTransactions(response.transactions);
      setMeta(response.meta);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load transactions.'));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, eventFilter, page]);

  useEffect(() => {
    void loadTransactions();
  }, [loadTransactions]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-brand-100 bg-white p-6 shadow-card">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-navy-900">Transaction Management</h1>
            <p className="mt-1 text-sm text-navy-600">
              Monitor bookings, quantities, totals, and customer details across StagePass.
            </p>
          </div>
          <p className="text-xs font-semibold text-navy-600">{meta.total} total transactions</p>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Search transaction code, event, or user email..."
            ariaLabel="Search admin transactions"
          />

          <select
            aria-label="Filter transactions by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as TransactionStatus | '');
              setPage(1);
            }}
            className="rounded-lg border border-surface-border bg-white px-3 py-2.5 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
          >
            <option value="">All Statuses</option>
            <option value="PENDING_PAYMENT">Pending Payment</option>
            <option value="WAITING_VERIFICATION">Waiting Verification</option>
            <option value="VERIFIED">Verified</option>
            <option value="REJECTED">Rejected</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <select
            aria-label="Filter transactions by event"
            value={eventFilter}
            onChange={(e) => {
              setEventFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-surface-border bg-white px-3 py-2.5 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
          >
            <option value="">All Events</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.eventName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading transactions..." />
      ) : error ? (
        <div className="rounded-xl border border-rose-200 bg-white p-6 text-sm text-rose-700 shadow-card">
          {error}
        </div>
      ) : transactions.length === 0 ? (
        <EmptyState
          title="No transactions found"
          description="No bookings match your current search or filter criteria."
        />
      ) : (
        <>
          <div className="overflow-hidden rounded-2xl border border-surface-border bg-white shadow-card">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-surface-border text-left text-sm">
                <thead className="bg-surface-page text-xs font-semibold uppercase tracking-wider text-navy-600">
                  <tr>
                    <th className="px-4 py-3.5">Code</th>
                    <th className="px-4 py-3.5">Customer</th>
                    <th className="px-4 py-3.5">Event</th>
                    <th className="px-4 py-3.5">Booked</th>
                    <th className="px-4 py-3.5">Qty</th>
                    <th className="px-4 py-3.5">Total</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {transactions.map((tx) => {
                    const badge = getTransactionStatusBadge(tx.status);
                    return (
                      <tr key={tx.id} className="hover:bg-surface-page/50">
                        <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-bold text-navy-900">
                          {tx.transactionCode}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-navy-900">
                            {tx.user?.name ?? tx.attendeeName ?? 'User'}
                          </p>
                          <p className="text-xs text-navy-600">
                            {tx.user?.email ?? tx.attendeeEmail ?? ''}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 font-medium text-navy-900">
                          {tx.event?.eventName ?? 'StagePass Event'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs text-navy-700">
                          {formatEventDate(tx.bookedAt)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-medium text-navy-900">
                          {tx.quantity}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-navy-900">
                          {formatCurrency(tx.totalAmount)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <StatusBadge label={badge.label} tone={badge.tone} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right">
                          <Link
                            to={`/admin/transactions/${tx.id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-surface-border px-2.5 py-1.5 text-xs font-semibold text-navy-800 hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Inspect
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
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
