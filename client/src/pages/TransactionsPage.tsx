import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ConfirmationModal } from '../components/common/ConfirmationModal';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingState } from '../components/common/LoadingState';
import { StatusBadge } from '../components/common/StatusBadge';
import { SearchBar } from '../components/events/SearchBar';
import { cancelBooking, fetchMyTransactions } from '../services/transaction.service';
import type { ApiPaginationMeta } from '../types/api';
import type { Transaction, TransactionStatus } from '../types/models';
import { getApiErrorMessage } from '../utils/error';
import { formatCurrency, formatEventDate, getTransactionStatusBadge } from '../utils/format';

const STATUS_TABS: Array<{ label: string; value: TransactionStatus | '' }> = [
  { label: 'All', value: '' },
  { label: 'Pending Payment', value: 'PENDING_PAYMENT' },
  { label: 'Waiting Verification', value: 'WAITING_VERIFICATION' },
  { label: 'Verified', value: 'VERIFIED' },
  { label: 'Rejected', value: 'REJECTED' },
  { label: 'Cancelled', value: 'CANCELLED' },
];

export function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [meta, setMeta] = useState<ApiPaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });

  const [statusFilter, setStatusFilter] = useState<TransactionStatus | ''>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [pendingCancel, setPendingCancel] = useState<Transaction | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchMyTransactions({
        status: statusFilter || undefined,
        search: search.trim() || undefined,
        page,
        limit: 10,
      });
      setTransactions(response.transactions);
      setMeta(response.meta);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load your transactions.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, page]);

  useEffect(() => {
    void loadTransactions();
  }, [loadTransactions]);

  const handleConfirmCancel = async () => {
    if (!pendingCancel) return;
    setCancelling(true);
    setActionError(null);
    try {
      await cancelBooking(pendingCancel.id);
      setPendingCancel(null);
      await loadTransactions();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to cancel booking.'));
      setPendingCancel(null);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-brand-100 bg-white p-6 shadow-card">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-navy-900">My Transactions</h1>
            <p className="mt-1 text-sm text-navy-600">
              Track your ticket reservations, booking totals, and cancellation status.
            </p>
          </div>
          <Link
            to="/events"
            className="inline-flex items-center justify-center rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
          >
            Browse Events
          </Link>
        </div>

        {/* Status filter tabs */}
        <div className="mt-5 flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.value);
                  setPage(1);
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'border border-surface-border bg-surface-page text-navy-700 hover:bg-brand-50'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="mt-4 max-w-md">
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Search by transaction code or event..."
            ariaLabel="Search transactions"
          />
        </div>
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
        <LoadingState label="Loading your transactions..." />
      ) : error ? (
        <div className="rounded-xl border border-rose-200 bg-white p-6 text-sm text-rose-700 shadow-card">
          {error}
        </div>
      ) : transactions.length === 0 ? (
        <EmptyState
          title="No transactions found"
          description="You don't have any bookings matching this filter yet."
          action={
            <Link
              to="/events"
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Explore Events
            </Link>
          }
        />
      ) : (
        <>
          <div className="overflow-hidden rounded-2xl border border-surface-border bg-white shadow-card">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-surface-border text-left text-sm">
                <thead className="bg-surface-page text-xs font-semibold uppercase tracking-wider text-navy-600">
                  <tr>
                    <th className="px-4 py-3.5">Code</th>
                    <th className="px-4 py-3.5">Event</th>
                    <th className="px-4 py-3.5">Booked</th>
                    <th className="px-4 py-3.5">Qty</th>
                    <th className="px-4 py-3.5">Total</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {transactions.map((tx) => {
                    const badge = getTransactionStatusBadge(tx.status);
                    const canCancel =
                      tx.status === 'PENDING_PAYMENT' || tx.status === 'WAITING_VERIFICATION';
                    return (
                      <tr key={tx.id} className="hover:bg-surface-page/50">
                        <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-bold text-navy-900">
                          {tx.transactionCode}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-navy-900">
                            {tx.event?.eventName ?? 'StagePass Event'}
                          </p>
                          {tx.event ? (
                            <p className="text-xs text-navy-600">
                              {formatEventDate(tx.event.eventDate)} · {tx.event.city}
                            </p>
                          ) : null}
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
                          <div className="inline-flex items-center gap-2">
                            <Link
                              to={`/transactions/${tx.id}`}
                              aria-label={`View ${tx.transactionCode}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-surface-border px-2.5 py-1.5 text-xs font-semibold text-navy-800 hover:bg-slate-50"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Details
                            </Link>
                            {canCancel ? (
                              <button
                                type="button"
                                onClick={() => setPendingCancel(tx)}
                                aria-label={`Cancel ${tx.transactionCode}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Cancel
                              </button>
                            ) : null}
                          </div>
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
                Page {meta.page} of {meta.totalPages} ({meta.total} total)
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

      <ConfirmationModal
        isOpen={Boolean(pendingCancel)}
        title="Cancel Booking"
        description={
          pendingCancel
            ? `Are you sure you want to cancel booking ${pendingCancel.transactionCode}? Reserved tickets will be released back to the event.`
            : ''
        }
        confirmLabel="Cancel Booking"
        loading={cancelling}
        onConfirm={() => void handleConfirmCancel()}
        onCancel={() => setPendingCancel(null)}
      />
    </div>
  );
}
