import { registerSchema, createEventSchema, purchaseTicketSchema } from '../../src/utils/validators';

describe('Validators', () => {
  describe('registerSchema', () => {
    it('accepts valid registration data', () => {
      const data = {
        email: 'creator@example.com',
        password: 'SecurePass1',
        firstName: 'Jane',
        lastName: 'Doe',
        role: 'CREATOR',
      };
      expect(() => registerSchema.parse(data)).not.toThrow();
    });

    it('rejects weak password', () => {
      const data = {
        email: 'user@example.com',
        password: 'weak',
        firstName: 'John',
        lastName: 'Doe',
      };
      expect(() => registerSchema.parse(data)).toThrow();
    });

    it('rejects invalid email', () => {
      const data = {
        email: 'not-an-email',
        password: 'SecurePass1',
        firstName: 'John',
        lastName: 'Doe',
      };
      expect(() => registerSchema.parse(data)).toThrow();
    });
  });

  describe('createEventSchema', () => {
    it('accepts valid event data', () => {
      const data = {
        title: 'Summer Concert',
        description: 'An amazing outdoor concert experience with top artists.',
        location: 'Lagos, Nigeria',
        startDate: new Date(Date.now() + 86400000 * 7).toISOString(),
        endDate: new Date(Date.now() + 86400000 * 7 + 10800000).toISOString(),
        capacity: 500,
        price: 5000,
        currency: 'NGN',
        reminders: [{ type: 'ONE_DAY' }, { type: 'ONE_WEEK' }],
      };
      expect(() => createEventSchema.parse(data)).not.toThrow();
    });
  });

  describe('purchaseTicketSchema', () => {
    it('accepts valid purchase', () => {
      const data = {
        eventId: '123e4567-e89b-12d3-a456-426614174000',
        quantity: 2,
      };
      expect(() => purchaseTicketSchema.parse(data)).not.toThrow();
    });

    it('rejects quantity > 20', () => {
      const data = {
        eventId: '123e4567-e89b-12d3-a456-426614174000',
        quantity: 25,
      };
      expect(() => purchaseTicketSchema.parse(data)).toThrow();
    });
  });
});
