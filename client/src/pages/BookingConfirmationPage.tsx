import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Calendar, CheckCircle2, MapPin, Receipt } from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { LoadingState } from '../components/common/LoadingState';
import { StatusBadge } from '../components/common/StatusBadge';
import { fetchMyTransactionById } from '../services/transaction.service';
import type { Transaction } from '../types/models';
import { getApiErrorMessage } from '../utils/error';
import { formatCurrency, formatEventDateTime, getTransactionStatusBadge } from '../utils/format';

interface ConfirmationLocationState {
  transaction?: Transaction;
}

export function BookingConfirmationPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const state = location.state as ConfirmationLocationState | null;

  const [transaction, setTransaction] = useState<Transaction | null>(state?.transaction ?? null);
  const [loading, setLoading] = useState(!state?.transaction);
  const [error, setError] = useState<string | null>(null);

  const loadTransaction = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMyTransactionById(id);
      setTransaction(data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load booking confirmation.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!transaction) {
      void loadTransaction();
    }
  }, [transaction, loadTransaction]);

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <LoadingState label="Loading your booking confirmation..." />
      </div>
    );
  }

  if (error || !transaction) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 sm:px-6">
        <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-card">
          <h1 className="text-xl font-bold text-navy-900">Confirmation Unavailable</h1>
          <p className="mt-2 text-sm text-rose-700">{error ?? 'Transaction not found.'}</p>
          <Link
            to="/transactions"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            View My Transactions
          </Link>
        </div>
      </div>
    );
  }

  const badge = getTransactionStatusBadge(transaction.status);

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-brand-100 bg-white p-6 shadow-card sm:p-8">
        <div className="flex flex-col items-center text-center">
          <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-7 w-7" />
          </span>
          <StatusBadge label={badge.label} tone={badge.tone} />
          <h1 className="mt-3 text-2xl font-bold text-navy-900">Booking Reserved!</h1>
          <p className="mt-1 text-sm text-navy-600">
            Your tickets are reserved under transaction code{' '}
            <span className="font-mono font-bold text-navy-900">
              {transaction.transactionCode}
            </span>
            .
          </p>
        </div>

        <div className="mt-8 grid gap-4 rounded-xl border border-surface-border bg-surface-page p-5 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-navy-600">Event</p>
            <p className="mt-1 font-bold text-navy-900">
              {transaction.event?.eventName ?? 'StagePass Event'}
            </p>
            {transaction.event ? (
              <div className="mt-2 space-y-1 text-xs text-navy-600">
                <p className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-brand-600" />
                  {formatEventDateTime(transaction.event.eventDate)}
                </p>
                <p className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-brand-600" />
                  {transaction.event.venue}, {transaction.event.city}
                </p>
              </div>
            ) : null}
          </div>

          <div className="space-y-1.5 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-navy-600">
              Order Summary
            </p>
            <div className="flex justify-between text-navy-700">
              <span>Quantity</span>
              <span className="font-semibold text-navy-900">{transaction.quantity}</span>
            </div>
            <div className="flex justify-between text-navy-700">
              <span>Price per Ticket</span>
              <span className="font-semibold text-navy-900">
                {formatCurrency(transaction.unitPrice)}
              </span>
            </div>
            <div className="flex justify-between border-t border-surface-border pt-1.5 font-bold text-navy-900">
              <span>Total Amount</span>
              <span className="text-brand-700">{formatCurrency(transaction.totalAmount)}</span>
            </div>
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-brand-200 bg-brand-50 p-4 text-xs leading-relaxed text-brand-800">
          Payment receipt upload and verification will be enabled in Phase 5. You can review or
          cancel this pending booking anytime from My Transactions.
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            to={`/transactions/${transaction.id}`}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
          >
            <Receipt className="h-4 w-4" />
            View Transaction Details
          </Link>
          <Link
            to="/transactions"
            className="inline-flex items-center gap-2 rounded-lg border border-surface-border bg-white px-4 py-2.5 text-sm font-semibold text-navy-800 hover:bg-slate-50"
          >
            My Transactions
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
