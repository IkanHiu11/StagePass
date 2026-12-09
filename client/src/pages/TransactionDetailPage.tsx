import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Calendar, MapPin, User, XCircle, Upload } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { ConfirmationModal } from '../components/common/ConfirmationModal';
import { LoadingState } from '../components/common/LoadingState';
import { StatusBadge } from '../components/common/StatusBadge';
import { cancelBooking, fetchMyTransactionById, getPaymentInstructions, submitPaymentProof } from '../services/transaction.service';
import type { Transaction } from '../types/models';
import { getApiErrorMessage } from '../utils/error';
import { formatCurrency, formatEventDateTime, getTransactionStatusBadge } from '../utils/format';

export function TransactionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [instructions, setInstructions] = useState<Awaited<ReturnType<typeof getPaymentInstructions>> | null>(null);
  const [receipt, setReceipt] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [paymentMessage, setPaymentMessage] = useState<string | null>(null);

  useEffect(() => { void getPaymentInstructions().then(setInstructions).catch(() => undefined); }, []);

  const loadTransaction = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMyTransactionById(id);
      setTransaction(data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load transaction details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadTransaction();
  }, [loadTransaction]);

  const handleCancel = async () => {
    if (!transaction) return;
    setCancelling(true);
    setActionError(null);
    try {
      const updated = await cancelBooking(transaction.id);
      setTransaction(updated);
      setConfirmOpen(false);
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to cancel booking.'));
      setConfirmOpen(false);
    } finally {
      setCancelling(false);
    }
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
            to="/transactions"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to My Transactions
          </Link>
        </div>
      </div>
    );
  }

  const badge = getTransactionStatusBadge(transaction.status);
  const canCancel =
    transaction.status === 'PENDING_PAYMENT' || transaction.status === 'WAITING_VERIFICATION';
  const canSubmitProof = transaction.status === 'PENDING_PAYMENT' || transaction.status === 'REJECTED';

  const handleProofSubmit = async () => {
    if (!receipt || uploading) return;
    setUploading(true);
    setActionError(null);
    try {
      await submitPaymentProof(transaction.id, receipt, setProgress);
      setPaymentMessage('Receipt submitted. Your payment is awaiting verification.');
      setReceipt(null);
      await loadTransaction();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to submit payment receipt.'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
      <Link
        to="/transactions"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to My Transactions
      </Link>

      <div className="rounded-2xl border border-surface-border bg-white p-6 shadow-card sm:p-8">
        <div className="flex flex-col justify-between gap-4 border-b border-surface-border pb-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-600">
              Transaction Code
            </p>
            <h1 className="mt-1 font-mono text-2xl font-bold text-navy-900">
              {transaction.transactionCode}
            </h1>
            <p className="mt-1 text-xs text-navy-600">
              Booked on {formatEventDateTime(transaction.bookedAt)}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <StatusBadge label={badge.label} tone={badge.tone} />
            {canCancel ? (
              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <XCircle className="h-4 w-4" />
                Cancel Booking
              </button>
            ) : null}
          </div>
        </div>

        {actionError ? (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
          >
            {actionError}
          </div>
        ) : null}

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div className="space-y-2 rounded-xl border border-surface-border bg-surface-page p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-600">
              Event Details
            </p>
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

          <div className="space-y-2 rounded-xl border border-surface-border bg-surface-page p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-600">
              Attendee Information
            </p>
            <div className="flex items-center gap-2 text-sm font-semibold text-navy-900">
              <User className="h-4 w-4 text-brand-600" />
              <span>{transaction.attendeeName ?? '—'}</span>
            </div>
            <p className="text-xs text-navy-600">{transaction.attendeeEmail ?? '—'}</p>
            {transaction.attendeePhone ? (
              <p className="text-xs text-navy-600">{transaction.attendeePhone}</p>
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
            <span>Ticket Quantity</span>
            <span className="font-semibold text-navy-900">{transaction.quantity}</span>
          </div>
          <div className="flex justify-between border-t border-surface-border pt-2 font-bold text-navy-900">
            <span>Total Amount</span>
            <span className="text-base text-brand-700">
              {formatCurrency(transaction.totalAmount)}
            </span>
          </div>
        </div>
        <section className="mt-6 rounded-xl border border-brand-100 bg-brand-50/50 p-5">
          <h2 className="font-bold text-navy-900">Bank transfer payment</h2>
          {instructions ? (
            <div className="mt-3 grid gap-2 text-sm text-navy-700 sm:grid-cols-2">
              <p>Bank: <strong>{instructions.bankName}</strong></p>
              <p>Account holder: <strong>{instructions.accountHolder}</strong></p>
              <p>Account number: <strong>{instructions.accountNumber}</strong></p>
              <p>Amount: <strong>{formatCurrency(transaction.totalAmount)}</strong></p>
              <p>Transaction code: <strong>{transaction.transactionCode}</strong></p>
              <p>{instructions.instructions}</p>
              {instructions.demonstration ? <p className="font-semibold text-amber-800 sm:col-span-2">Demonstration payment details — do not transfer real funds.</p> : null}
            </div>
          ) : <p className="mt-2 text-sm">Loading payment instructions…</p>}
          {transaction.paymentProofs?.map((proof) => (
            <p key={proof.id} className="mt-3 text-sm text-navy-700">
              Receipt: {proof.originalName} · submitted {formatEventDateTime(proof.submittedAt)}
            </p>
          ))}
          {transaction.status === 'REJECTED' && transaction.rejectionReason ? (
            <p className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">Rejection reason: {transaction.rejectionReason}</p>
          ) : null}
          {paymentMessage ? <p role="status" className="mt-3 text-sm font-semibold text-emerald-700">{paymentMessage}</p> : null}
          {canSubmitProof ? (
            <div className="mt-4 space-y-2">
              <label className="block text-sm font-medium text-navy-800" htmlFor="payment-receipt">Payment receipt (JPEG, PNG, WEBP, PDF; max 5 MB)</label>
              <input id="payment-receipt" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                onChange={(event) => {
                  const selected = event.target.files?.[0] ?? null;
                  const valid = selected && selected.size <= 5 * 1024 * 1024 && ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(selected.type);
                  setReceipt(valid ? selected : null);
                  if (selected && !valid) setActionError('Choose a JPEG, PNG, WEBP, or PDF file no larger than 5 MB.');
                }} />
              {uploading ? <progress aria-label="Upload progress" max={100} value={progress} className="w-full" /> : null}
              <button type="button" disabled={!receipt || uploading} onClick={() => void handleProofSubmit()}
                className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                <Upload className="h-4 w-4" />{uploading ? `Uploading ${progress}%` : transaction.status === 'REJECTED' ? 'Resubmit receipt' : 'Submit payment receipt'}
              </button>
            </div>
          ) : <p className="mt-3 text-sm text-navy-600">Payment status: {transaction.status.replaceAll('_', ' ')}</p>}
        </section>
      </div>

      <ConfirmationModal
        isOpen={confirmOpen}
        title="Cancel Booking"
        description={`Are you sure you want to cancel booking ${transaction.transactionCode}? Reserved tickets will be restored.`}
        confirmLabel="Cancel Booking"
        loading={cancelling}
        onConfirm={() => void handleCancel()}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
