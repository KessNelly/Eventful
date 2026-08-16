import QRCode from 'qrcode';
import crypto from 'crypto';
import { config } from '../config';

export interface QRPayload {
  ticketId: string;
  eventId: string;
  userId: string;
  issuedAt: number;
}

function signPayload(payload: QRPayload): string {
  const data = JSON.stringify(payload);
  const hmac = crypto.createHmac('sha256', config.qrSecret).update(data).digest('hex');
  return Buffer.from(JSON.stringify({ data: payload, sig: hmac })).toString('base64url');
}

export function verifyQRPayload(encoded: string): QRPayload | null {
  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    const { data, sig } = decoded as { data: QRPayload; sig: string };
    const expected = crypto
      .createHmac('sha256', config.qrSecret)
      .update(JSON.stringify(data))
      .digest('hex');
    if (sig !== expected) return null;
    return data;
  } catch {
    return null;
  }
}

export async function generateQRCode(payload: QRPayload): Promise<{ data: string; image: string }> {
  const signed = signPayload(payload);
  const image = await QRCode.toDataURL(signed, {
    errorCorrectionLevel: 'H',
    type: 'image/png',
    margin: 2,
    width: 300,
    color: {
      dark: '#000000',
      light: '#FFFFFF',
    },
  });
  return { data: signed, image };
}

export function generateShareUrl(shareSlug: string): string {
  return `${config.frontendUrl}/events/${shareSlug}`;
}
