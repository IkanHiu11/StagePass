import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Calendar, MapPin, User } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { LoadingState } from '../components/common/LoadingState';
import { StatusBadge } from '../components/common/StatusBadge';
import { fetchAdminTransactionById, fetchPaymentProofUrl, reviewPayment } from '../services/transaction.service';
import type { Transaction } from '../types/models';
import { getApiErrorMessage } from '../utils/error';
import { formatCurrency, formatEventDateTime, getTransactionStatusBadge } from '../utils/format';

export function AdminTransactionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [proofUrls, setProofUrls] = useState<Record<string, string>>({});
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const loadTransaction = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminTransactionById(id);
      setTransaction(data);
      const proofs = data.paymentProofs ?? [];
      const urls = await Promise.all(proofs.map(async (proof) => [proof.id, await fetchPaymentProofUrl(proof.id)] as const));
      setProofUrls(Object.fromEntries(urls));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load transaction details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadTransaction();
  }, [loadTransaction]);

  const review = async (action: 'verify' | 'reject') => {
    if (!transaction || busy) return;
    if (action === 'verify' && !window.confirm('Approve this payment?')) return;
    if (action === 'reject' && (!reason.trim() || !window.confirm('Reject this payment with the entered reason?'))) return;
    setBusy(true);
    setError(null);
    try {
      await reviewPayment(transaction.id, action, reason);
      setNotice(action === 'verify' ? 'Payment approved.' : 'Payment rejected.');
      setReason('');
      await loadTransaction();
    } catch (err) { setError(getApiErrorMessage(err, 'Unable to review payment.')); }
    finally { setBusy(false); }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <LoadingState label="Loading transaction details..." />
      </div>
    );
  }

  if (error || !transaction) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 sm:px-6">
        <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-card">
          <h1 className="text-xl font-bold text-navy-900">Transaction Unavailable</h1>
          <p className="mt-2 text-sm text-rose-700">{error ?? 'Transaction not found.'}</p>
          <Link
            to="/admin/transactions"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Admin Transactions
          </Link>
        </div>
      </div>
    );
  }

  const badge = getTransactionStatusBadge(transaction.status);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
      <Link
        to="/admin/transactions"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Admin Transactions
      </Link>

      <div className="rounded-2xl border border-surface-border bg-white p-6 shadow-card sm:p-8">
        <div className="flex flex-col justify-between gap-4 border-b border-surface-border pb-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-600">
              Admin Transaction Inspection
            </p>
            <h1 className="mt-1 font-mono text-2xl font-bold text-navy-900">
              {transaction.transactionCode}
            </h1>
            <p className="mt-1 text-xs text-navy-600">
              Booked on {formatEventDateTime(transaction.bookedAt)}
            </p>
          </div>
          <StatusBadge label={badge.label} tone={badge.tone} />
        </div>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div className="space-y-2 rounded-xl border border-surface-border bg-surface-page p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-600">
              Customer &amp; Attendee
            </p>
            <div className="flex items-center gap-2 text-sm font-semibold text-navy-900">
              <User className="h-4 w-4 text-brand-600" />
              <span>{transaction.user?.name ?? transaction.attendeeName ?? 'User'}</span>
            </div>
            <p className="text-xs text-navy-600">
              Account: {transaction.user?.email ?? '—'}
            </p>
            <p className="text-xs text-navy-600">
              Attendee: {transaction.attendeeName ?? '—'} ({transaction.attendeeEmail ?? '—'})
            </p>
            {transaction.attendeePhone ? (
              <p className="text-xs text-navy-600">Phone: {transaction.attendeePhone}</p>
            ) : null}
          </div>

          <div className="space-y-2 rounded-xl border border-surface-border bg-surface-page p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-600">Event</p>
            <p className="text-base font-bold text-navy-900">
              {transaction.event?.eventName ?? 'StagePass Event'}
            </p>
            {transaction.event ? (
              <div className="space-y-1 text-xs text-navy-600">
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
        </div>

        <div className="mt-6 space-y-2 rounded-xl border border-surface-border p-4 text-sm">
          <div className="flex justify-between text-navy-700">
            <span>Unit Price</span>
            <span className="font-semibold text-navy-900">
              {formatCurrency(transaction.unitPrice)}
            </span>
          </div>
          <div className="flex justify-between text-navy-700">
            <span>Quantity</span>
            <span className="font-semibold text-navy-900">{transaction.quantity}</span>
          </div>
          <div className="flex justify-between border-t border-surface-border pt-2 font-bold text-navy-900">
            <span>Total Amount</span>
            <span className="text-base text-brand-700">
              {formatCurrency(transaction.totalAmount)}
            </span>
          </div>
        </div>

        {notice ? <p role="status" className="mt-4 text-sm font-semibold text-emerald-700">{notice}</p> : null}
        {transaction.paymentProofs?.map((proof) => (
          <div key={proof.id} className="mt-5 rounded-xl border border-surface-border p-4">
            <p className="text-sm font-semibold">{proof.originalName} · {formatEventDateTime(proof.submittedAt)}</p>
            {proofUrls[proof.id] ? proof.mimeType === 'application/pdf'
              ? <a className="text-brand-700 underline" href={proofUrls[proof.id]} target="_blank" rel="noreferrer">Open receipt PDF</a>
              : <a href={proofUrls[proof.id]} target="_blank" rel="noreferrer"><img className="mt-3 max-h-96 rounded-lg" src={proofUrls[proof.id]} alt="Private payment receipt preview" /></a>
              : <p>Loading private receipt…</p>}
          </div>
        ))}
        {transaction.status === 'WAITING_VERIFICATION' ? (
          <div className="mt-5 space-y-3 rounded-xl border border-brand-200 bg-brand-50 p-4">
            <button type="button" disabled={busy} onClick={() => void review('verify')} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Approve payment</button>
            <label className="block text-sm font-medium" htmlFor="rejection-reason">Rejection reason (required)</label>
            <textarea id="rejection-reason" value={reason} maxLength={2000} onChange={(event) => setReason(event.target.value)} className="w-full rounded-lg border p-3" />
            <button type="button" disabled={busy || !reason.trim()} onClick={() => void review('reject')} className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Reject payment</button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
