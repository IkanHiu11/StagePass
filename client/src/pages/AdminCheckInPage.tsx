import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import jsQR from 'jsqr';
import { Camera, CameraOff, CheckCircle2, Loader2, ScanLine, XCircle } from 'lucide-react';
import { StatusBadge } from '../components/common/StatusBadge';
import { verifyTicketCheckIn } from '../services/ticket.service';
import type { Ticket } from '../types/models';
import { getApiErrorMessage } from '../utils/error';
import { formatEventDateTime } from '../utils/format';

export function AdminCheckInPage() {
  const [token, setToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkedInTicket, setCheckedInTicket] = useState<Ticket | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const submitToken = useCallback(
    async (rawToken: string) => {
      const trimmed = rawToken.trim();
      if (!trimmed || submitting) return;

      setSubmitting(true);
      setError(null);
      setCheckedInTicket(null);
      try {
        const ticket = await verifyTicketCheckIn(trimmed);
        setCheckedInTicket(ticket);
        setToken('');
      } catch (err) {
        setError(getApiErrorMessage(err, 'Ticket verification failed.'));
      } finally {
        setSubmitting(false);
      }
    },
    [submitting],
  );

  const scanFrame = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) {
      rafRef.current = requestAnimationFrame(scanFrame);
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height);
      if (code?.data) {
        stopCamera();
        setToken(code.data);
        void submitToken(code.data);
        return;
      }
    }
    rafRef.current = requestAnimationFrame(scanFrame);
  }, [stopCamera, submitToken]);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not supported in this browser. Use manual token entry.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      rafRef.current = requestAnimationFrame(scanFrame);
    } catch {
      setCameraError('Unable to access camera. Check permissions or use manual token entry.');
    }
  };

  const handleManualSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!token.trim()) {
      setError('Please enter or scan a QR ticket token.');
      return;
    }
    void submitToken(token);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-brand-100 bg-white p-6 shadow-card sm:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <StatusBadge label="Gate Check-In" tone="info" />
            <h1 className="mt-2 text-2xl font-bold text-navy-900">Ticket QR Check-In</h1>
            <p className="mt-1 text-sm text-navy-600">
              Scan an attendee&apos;s QR code or enter a ticket token manually to validate admission.
            </p>
          </div>

          <button
            type="button"
            onClick={() => (cameraActive ? stopCamera() : void startCamera())}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-100"
          >
            {cameraActive ? (
              <>
                <CameraOff className="h-4 w-4" />
                Stop Camera
              </>
            ) : (
              <>
                <Camera className="h-4 w-4" />
                Scan with Camera
              </>
            )}
          </button>
        </div>

        {cameraError ? (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
            {cameraError}
          </div>
        ) : null}

        {cameraActive ? (
          <div className="mt-5 overflow-hidden rounded-xl border border-surface-border bg-navy-900 p-3">
            <video ref={videoRef} className="mx-auto max-h-72 rounded-lg" muted playsInline />
            <canvas ref={canvasRef} className="hidden" />
          </div>
        ) : null}

        <form onSubmit={handleManualSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="qr-token-input" className="block text-sm font-semibold text-navy-800">
              QR Ticket Token
            </label>
            <div className="mt-1.5 flex flex-col gap-3 sm:flex-row">
              <input
                id="qr-token-input"
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste or scan ticket QR token..."
                disabled={submitting}
                className="flex-1 rounded-lg border border-surface-border bg-white px-3.5 py-2.5 font-mono text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  <>
                    <ScanLine className="h-4 w-4" />
                    Verify &amp; Check In
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-white p-6 shadow-card"
        >
          <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-rose-600" />
          <div>
            <h2 className="text-base font-bold text-rose-700">Admission Rejected</h2>
            <p className="mt-1 text-sm text-navy-700">{error}</p>
          </div>
        </div>
      ) : null}

      {checkedInTicket ? (
        <div
          role="status"
          className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-card"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
            <div className="flex-1 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-emerald-800">Admission Approved</h2>
                <StatusBadge label="Checked In" tone="success" />
              </div>
              <p className="font-mono text-sm font-bold text-navy-900">
                {checkedInTicket.ticketCode}
              </p>
              <div className="grid gap-2 pt-2 text-sm text-navy-700 sm:grid-cols-2">
                <p>
                  <span className="font-semibold text-navy-900">Event:</span>{' '}
                  {checkedInTicket.event?.eventName ?? 'StagePass Event'}
                </p>
                <p>
                  <span className="font-semibold text-navy-900">Attendee:</span>{' '}
                  {checkedInTicket.transaction?.attendeeName ?? 'Ticket Holder'}
                </p>
                <p>
                  <span className="font-semibold text-navy-900">Checked In At:</span>{' '}
                  {checkedInTicket.checkedInAt
                    ? formatEventDateTime(checkedInTicket.checkedInAt)
                    : 'Just now'}
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
