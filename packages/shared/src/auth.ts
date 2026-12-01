import { z } from 'zod';

// Shared by the API (validation at the boundary) and the web signup modal (M3).

export const email = z.string().trim().toLowerCase().max(254).pipe(z.email('Invalid email'));

// E.164: "+" then country code and number, 8–15 digits in total.
export const phone = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{7,14}$/, 'Use international format, e.g. +393401234567');

const name = z.string().trim().min(1, 'Required').max(80);

// NIST SP 800-63B: length only, no composition rules. Max bounds hashing cost.
export const password = z.string().min(10, 'At least 10 characters').max(128);

export const signupSchema = z
  .object({
    email,
    emailConfirm: email,
    phone,
    firstName: name,
    lastName: name,
    password,
    passwordConfirm: z.string(),
    acceptTerms: z.literal(true, 'You must accept the terms'),
  })
  .refine((d) => d.email === d.emailConfirm, {
    path: ['emailConfirm'],
    message: 'Emails do not match',
  })
  .refine((d) => d.password === d.passwordConfirm, {
    path: ['passwordConfirm'],
    message: 'Passwords do not match',
  });

// Login does not enforce the password rules: old/legacy rules must still be able to log in.
export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(128),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
