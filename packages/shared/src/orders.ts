import { z } from 'zod';

export type Currency = 'eur' | 'brl';

// Single source of truth for prices, in cents. The client never sends an amount.
export const PRICES: Record<Currency, number> = { eur: 500, brl: 2990 };

/** Brazilian phone numbers pay in BRL, everyone else in EUR. */
export const currencyForPhone = (e164: string): Currency => (e164.startsWith('+55') ? 'brl' : 'eur');

const LABELS: Record<Currency, string> = { eur: '€5', brl: 'R$29,90' };
export const formatPrice = (currency: Currency) => LABELS[currency];

const isoDate = z.iso.date('Use the date picker');

export const createOrderSchema = z.object({
  birthDate: isoDate
    .refine((d) => d >= '1900-01-01', 'Date must be after 1900')
    .refine((d) => d <= new Date().toISOString().slice(0, 10), 'Date cannot be in the future'),
  birthTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM'),
  placeId: z.number().int().positive('Pick a place from the list'),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
