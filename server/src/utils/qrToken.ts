import crypto from 'node:crypto';
import QRCode from 'qrcode';

export function generateRawQrToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashQrToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
}

export function generateTicketCode(year = new Date().getUTCFullYear()): string {
  const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `TKT-${year}-${suffix}`;
}

export async function renderQrDataUrl(rawToken: string): Promise<string> {
  return QRCode.toDataURL(rawToken, {
    width: 280,
    margin: 1,
    errorCorrectionLevel: 'M',
  });
}
