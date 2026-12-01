import { describe, expect, it } from 'vitest';
import { loginSchema, signupSchema } from './index.ts';

const valid = {
  email: 'Ana@Example.com ',
  emailConfirm: 'ana@example.com',
  phone: '+393401234567',
  firstName: ' Ana ',
  lastName: 'Rossi',
  password: 'correct horse',
  passwordConfirm: 'correct horse',
  acceptTerms: true,
};

function errorsFor(input: unknown) {
  const r = signupSchema.safeParse(input);
  return r.success ? {} : Object.fromEntries(r.error.issues.map((i) => [i.path.join('.'), i.message]));
}

describe('signupSchema', () => {
  it('accepts valid input and normalizes email and names', () => {
    const d = signupSchema.parse(valid);
    expect(d.email).toBe('ana@example.com');
    expect(d.firstName).toBe('Ana');
  });

  it('accepts unicode names and a Brazilian phone', () => {
    expect(signupSchema.safeParse({ ...valid, firstName: 'João', lastName: 'Çelik-Müller', phone: '+5511987654321' }).success).toBe(true);
  });

  it.each([
    ['email', { email: 'not-an-email', emailConfirm: 'not-an-email' }],
    ['email', { email: `${'a'.repeat(250)}@x.com`, emailConfirm: `${'a'.repeat(250)}@x.com` }],
    ['emailConfirm', { emailConfirm: 'other@example.com' }],
    ['phone', { phone: '3401234567' }],
    ['phone', { phone: '+0123456789' }],
    ['phone', { phone: '+1234567' }],
    ['phone', { phone: '+1234567890123456' }],
    ['firstName', { firstName: '   ' }],
    ['lastName', { lastName: 'x'.repeat(81) }],
    ['password', { password: 'short', passwordConfirm: 'short' }],
    ['password', { password: 'x'.repeat(129), passwordConfirm: 'x'.repeat(129) }],
    ['passwordConfirm', { passwordConfirm: 'different!!' }],
    ['acceptTerms', { acceptTerms: false }],
  ])('rejects bad %s', (field, patch) => {
    expect(errorsFor({ ...valid, ...patch })).toHaveProperty(field);
  });

  it('accepts boundary lengths', () => {
    const pw = 'x'.repeat(128);
    expect(signupSchema.safeParse({ ...valid, password: pw, passwordConfirm: pw, firstName: 'x'.repeat(80) }).success).toBe(true);
    expect(signupSchema.safeParse({ ...valid, password: 'x'.repeat(10), passwordConfirm: 'x'.repeat(10) }).success).toBe(true);
  });
});

describe('loginSchema', () => {
  it('normalizes email and requires a password', () => {
    expect(loginSchema.parse({ email: ' A@B.co ', password: 'p' }).email).toBe('a@b.co');
    expect(loginSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false);
    expect(loginSchema.safeParse({ email: 'a@b.co', password: 'x'.repeat(129) }).success).toBe(false);
  });
});
