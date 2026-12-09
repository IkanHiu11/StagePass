import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchPayments } from '../services/transaction.service';
import { fetchEvents } from '../services/event.service';
import type { EventItem, Transaction, TransactionStatus } from '../types/models';
import { formatCurrency } from '../utils/format';

export function AdminPaymentsPage() {
  const [rows, setRows] = useState<Transaction[]>([]);
  const [search, setSearch] = useState('');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [eventId, setEventId] = useState('');
  const [status, setStatus] = useState<TransactionStatus | ''>('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetchPayments({ search: search || undefined, eventId: eventId || undefined, status: status || undefined, page, limit: 10 });
      setRows(response.transactions); setTotalPages(response.meta.totalPages);
    } catch { setError('Unable to load payment verification queue.'); }
    finally { setLoading(false); }
  }, [page, search, eventId, status]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { void fetchEvents({ limit: 50 }).then((result) => setEvents(result.events)).catch(() => undefined); }, []);
  return <main className="mx-auto max-w-6xl space-y-5 px-4 py-10">
    <h1 className="text-2xl font-bold text-navy-900">Payment verification</h1>
    <div className="grid gap-3 sm:grid-cols-3">
      <input aria-label="Search payments" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search transaction, event, or email" className="rounded-lg border p-3" />
      <select aria-label="Filter payments by event" value={eventId} onChange={(e) => { setEventId(e.target.value); setPage(1); }} className="rounded-lg border p-3">
        <option value="">All events</option>{events.map((event) => <option key={event.id} value={event.id}>{event.eventName}</option>)}
      </select>
      <select aria-label="Filter payments by status" value={status} onChange={(e) => { setStatus(e.target.value as TransactionStatus | ''); setPage(1); }} className="rounded-lg border p-3">
        <option value="">Awaiting verification</option><option value="PENDING_PAYMENT">Pending payment</option><option value="WAITING_VERIFICATION">Waiting verification</option><option value="REJECTED">Rejected</option><option value="VERIFIED">Verified</option><option value="CANCELLED">Cancelled</option>
      </select>
    </div>
    {error && <p role="alert" className="text-rose-700">{error}</p>}
    {loading ? <p>Loading payments…</p> : rows.length === 0 ? <p>No payments awaiting verification.</p> : <div className="overflow-x-auto rounded-xl border bg-white">
      <table className="w-full text-left text-sm"><thead><tr><th className="p-3">Transaction</th><th className="p-3">Event</th><th className="p-3">User</th><th className="p-3">Amount</th><th className="p-3">Receipt</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id} className="border-t"><td className="p-3"><Link className="text-brand-700 underline" to={`/admin/transactions/${row.id}`}>{row.transactionCode}</Link></td><td className="p-3">{row.event?.eventName}</td><td className="p-3">{row.user?.email}</td><td className="p-3">{formatCurrency(row.totalAmount)}</td><td className="p-3">{row.paymentProofs?.[0]?.originalName ?? 'No receipt'}</td></tr>)}</tbody>
      </table>
    </div>}
    <div className="flex items-center gap-4"><button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {totalPages}</span><button disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</button></div>
  </main>;
}
