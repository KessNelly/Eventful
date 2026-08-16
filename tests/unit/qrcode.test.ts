import { generateQRCode, verifyQRPayload } from '../../src/utils/qrcode';

// Mock config
jest.mock('../../src/config', () => ({
  config: {
    qrSecret: 'test-qr-secret-key-123456',
    frontendUrl: 'http://localhost:5173',
  },
}));

describe('QR Code Utils', () => {
  const payload = {
    ticketId: 'ticket-uuid-123',
    eventId: 'event-uuid-456',
    userId: 'user-uuid-789',
    issuedAt: Date.now(),
  };

  it('should generate a valid QR code data and image', async () => {
    const result = await generateQRCode(payload);
    expect(result.data).toBeDefined();
    expect(result.image).toMatch(/^data:image\/png;base64,/);
  });

  it('should verify a valid signed payload', async () => {
    const { data } = await generateQRCode(payload);
    const verified = verifyQRPayload(data);
    expect(verified).not.toBeNull();
    expect(verified!.ticketId).toBe(payload.ticketId);
    expect(verified!.eventId).toBe(payload.eventId);
    expect(verified!.userId).toBe(payload.userId);
  });

  it('should reject tampered payload', async () => {
    const { data } = await generateQRCode(payload);
    // Tamper the base64
    const tampered = data.slice(0, -5) + 'XXXXX';
    const verified = verifyQRPayload(tampered);
    expect(verified).toBeNull();
  });

  it('should reject invalid base64', () => {
    const verified = verifyQRPayload('not-valid-base64!!!');
    expect(verified).toBeNull();
  });
});
