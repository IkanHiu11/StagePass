import { Download, Printer, QrCode, ShieldAlert } from 'lucide-react';
import { getTicketDownloadUrl } from '../../services/ticket.service';
import type { Ticket } from '../../types/models';
import { formatEventDateTime, getTicketStatusBadge } from '../../utils/format';
import { StatusBadge } from '../common/StatusBadge';

interface QRCodeCardProps {
  ticket: Ticket;
}

export function QRCodeCard({ ticket }: QRCodeCardProps) {
  const badge = getTicketStatusBadge(ticket.status);
  const canShowQr =
    ticket.status === 'VALID' &&
    ticket.transaction?.status === 'VERIFIED' &&
    Boolean(ticket.qrCode);

  return (
    <div className="rounded-2xl border border-surface-border bg-white p-6 shadow-card print:border-slate-300 print:shadow-none sm:p-8">
      <div className="flex flex-col justify-between gap-4 border-b border-surface-border pb-5 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
            StagePass E-Ticket
          </p>
          <h1 className="mt-1 text-2xl font-bold text-navy-900">
            {ticket.event?.eventName ?? 'StagePass Event'}
          </h1>
          {ticket.event ? (
            <p className="mt-1 text-sm text-navy-600">
              {formatEventDateTime(ticket.event.eventDate)} · {ticket.event.venue},{' '}
              {ticket.event.city}
            </p>
          ) : null}
        </div>
        <StatusBadge label={badge.label} tone={badge.tone} />
      </div>

      <div className="mt-6 grid items-center gap-8 md:grid-cols-2">
        <div className="space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-600">
              Ticket Code
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-navy-900">{ticket.ticketCode}</p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-600">
              Attendee
            </p>
            <p className="mt-1 text-sm font-semibold text-navy-900">
              {ticket.transaction?.attendeeName ?? 'Ticket Holder'}
            </p>
            {ticket.transaction?.attendeeEmail ? (
              <p className="text-xs text-navy-600">{ticket.transaction.attendeeEmail}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-surface-border bg-surface-page p-3.5 text-xs">
            <div>
              <p className="font-semibold text-navy-600">Issued</p>
              <p className="mt-0.5 font-medium text-navy-900">
                {formatEventDateTime(ticket.issuedAt)}
              </p>
            </div>
            <div>
              <p className="font-semibold text-navy-600">Check-In</p>
              <p className="mt-0.5 font-medium text-navy-900">
                {ticket.checkedInAt ? formatEventDateTime(ticket.checkedInAt) : 'Not checked in'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center rounded-2xl border border-brand-100 bg-surface-page p-6">
          {canShowQr && ticket.qrCode ? (
            <>
              <img
                src={ticket.qrCode}
                alt={`QR Code for ${ticket.ticketCode}`}
                className="h-52 w-52 rounded-xl border border-surface-border bg-white p-2 shadow-sm"
              />
              <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-navy-600">
                <QrCode className="h-3.5 w-3.5 text-brand-600" />
                Present this QR code at the event entrance
              </p>
            </>
          ) : (
            <div className="flex flex-col items-center py-6 text-center">
              <ShieldAlert className="h-10 w-10 text-rose-500" />
              <p className="mt-2 text-sm font-semibold text-navy-900">QR Code Unavailable</p>
              <p className="mt-1 text-xs text-navy-600">
                {ticket.status === 'USED'
                  ? 'This ticket has already been checked in.'
                  : 'This ticket is not active for admission.'}
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-surface-border pt-5 print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg border border-surface-border bg-white px-4 py-2 text-sm font-semibold text-navy-800 hover:bg-slate-50"
        >
          <Printer className="h-4 w-4" />
          Print Ticket
        </button>
        {ticket.status !== 'CANCELLED' ? (
          <a
            href={getTicketDownloadUrl(ticket.id)}
            download={`StagePass-${ticket.ticketCode}.html`}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
          >
            <Download className="h-4 w-4" />
            Download E-Ticket
          </a>
        ) : null}
      </div>
    </div>
  );
}
