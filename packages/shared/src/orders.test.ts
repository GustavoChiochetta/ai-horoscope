import { describe, expect, it } from 'vitest';
import { createOrderSchema, currencyForPhone, formatPrice, PRICES } from './index.ts';

describe('prices', () => {
  it('picks BRL for Brazilian phones and EUR otherwise', () => {
    expect(currencyForPhone('+5511987654321')).toBe('brl');
    expect(currencyForPhone('+393401234567')).toBe('eur');
    expect(currencyForPhone('+15551234567')).toBe('eur');
  });

  it('has fixed prices and labels', () => {
    expect(PRICES).toEqual({ eur: 500, brl: 2990 });
    expect(formatPrice('eur')).toBe('€5');
    expect(formatPrice('brl')).toBe('R$29,90');
  });
});

describe('createOrderSchema', () => {
  const valid = { birthDate: '1990-07-15', birthTime: '14:30', placeId: 3173435 };

  it('accepts valid input', () => {
    expect(createOrderSchema.parse(valid)).toEqual(valid);
  });

  it.each([
    ['birthDate', { birthDate: '2999-01-01' }],
    ['birthDate', { birthDate: '1899-12-31' }],
    ['birthDate', { birthDate: '15/07/1990' }],
    ['birthTime', { birthTime: '25:00' }],
    ['birthTime', { birthTime: '9:30' }],
    ['placeId', { placeId: 0 }],
    ['placeId', { placeId: 1.5 }],
  ])('rejects bad %s', (field, patch) => {
    const r = createOrderSchema.safeParse({ ...valid, ...patch });
    expect(r.success).toBe(false);
    expect(r.error!.issues[0]!.path).toEqual([field]);
  });
});
