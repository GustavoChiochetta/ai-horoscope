import { useEffect, useState } from 'react';
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import { createOrderSchema, currencyForPhone, formatPrice, loginSchema, signupSchema } from '@ai-horoscope/shared';
import type { ZodType } from 'zod';
import { api, ApiError, type Country, type FieldErrors, type Place, type User } from '../api.ts';
import { FieldError, TextField } from './fields.tsx';
import { PhoneInput } from './PhoneInput.tsx';
import { PlaceCombobox } from './PlaceCombobox.tsx';

type Mode = 'signup' | 'login' | 'loggedIn';
type Birth = { birthDate: string; birthTime: string; place: Place | null };

const BIRTH_KEY = 'signup-birth'; // kept for "Try again" after a cancelled payment
const loadBirth = (): Birth => JSON.parse(sessionStorage.getItem(BIRTH_KEY) ?? 'null') ?? { birthDate: '', birthTime: '', place: null };

const emptyAccount = { email: '', emailConfirm: '', phone: '', firstName: '', lastName: '', password: '', passwordConfirm: '', acceptTerms: false };

/** Field errors from a zod schema, or null when valid. */
function check(schema: ZodType, data: unknown): FieldErrors | null {
  const r = schema.safeParse(data);
  if (r.success) return null;
  const errors: FieldErrors = {};
  for (const issue of r.error.issues) errors[String(issue.path[0])] ??= [issue.message];
  return errors;
}

type Props = { open: boolean; onClose: () => void; redirect?: (url: string) => void };

export function SignupModal({ open, onClose, redirect = (url) => window.location.assign(url) }: Props) {
  const [mode, setMode] = useState<Mode>('signup');
  const [user, setUser] = useState<User | null>(null);
  const [countries, setCountries] = useState<Country[]>([]);
  const [account, setAccount] = useState(emptyAccount);
  const [birth, setBirth] = useState<Birth>(loadBirth);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    api.get<User>('/me').then((u) => (setUser(u), setMode('loggedIn')), () => setMode((m) => (m === 'loggedIn' ? 'signup' : m)));
    api.get<Country[]>('/countries').then(setCountries, () => {});
  }, [open]);

  const set = (patch: Partial<typeof account>) => setAccount((a) => ({ ...a, ...patch }));
  const err = (field: string) => errors[field]?.[0];
  const phone = user?.phone ?? account.phone;
  const order = { birthDate: birth.birthDate, birthTime: birth.birthTime, placeId: birth.place?.id ?? 0 };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setNotice('');
    const accountErrors = mode === 'signup' ? check(signupSchema, account) : mode === 'login' ? check(loginSchema, account) : null;
    const found = { ...accountErrors, ...check(createOrderSchema, order) };
    setErrors(found);
    if (Object.keys(found).length) return;

    setBusy(true);
    sessionStorage.setItem(BIRTH_KEY, JSON.stringify(birth));
    try {
      if (mode === 'signup') await api.post('/auth/signup', account);
      if (mode === 'login') await api.post('/auth/login', { email: account.email, password: account.password });
      const { checkoutUrl } = await api.post<{ checkoutUrl: string }>('/orders', order);
      redirect(checkoutUrl);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      if (error.status === 409) {
        setMode('login');
        setNotice('This email already has an account. Log in to continue.');
      } else {
        setErrors(error.fields);
        setNotice(error.fields && Object.keys(error.fields).length ? '' : error.message);
      }
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} className="relative z-50">
      <DialogBackdrop className="fixed inset-0 bg-black/70" />
      <div className="fixed inset-0 overflow-y-auto">
        <div className="flex min-h-full items-stretch justify-center sm:items-center sm:p-6">
          <DialogPanel className="w-full bg-slate-950 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4 text-left text-slate-100 sm:max-w-lg sm:rounded-2xl sm:border sm:border-slate-800 sm:p-8">
            <div className="mb-4 flex items-center justify-between gap-4">
              <DialogTitle className="text-xl font-semibold">{mode === 'login' ? 'Log in' : 'Your birth chart'}</DialogTitle>
              <button type="button" onClick={onClose} aria-label="Close" className="min-h-11 min-w-11 rounded-full text-2xl text-slate-400 hover:text-slate-100">×</button>
            </div>

            <form onSubmit={submit} noValidate className="flex flex-col gap-4">
              {notice && <p role="status" className="rounded-lg bg-violet-500/15 p-3 text-sm text-violet-100">{notice}</p>}

              {mode !== 'loggedIn' && (
                <fieldset className="flex flex-col gap-4">
                  <legend className="sr-only">Account</legend>
                  <TextField label="Email" type="email" autoComplete="email" value={account.email} onChange={(e) => set({ email: e.target.value })} error={err('email')} />
                  {mode === 'signup' && (
                    <>
                      <TextField label="Confirm email" type="email" autoComplete="email" value={account.emailConfirm} onChange={(e) => set({ emailConfirm: e.target.value })} error={err('emailConfirm')} />
                      <PhoneInput countries={countries} onChange={(p) => set({ phone: p })} error={err('phone')} />
                      <div className="grid gap-4 sm:grid-cols-2">
                        <TextField label="First name" autoComplete="given-name" value={account.firstName} onChange={(e) => set({ firstName: e.target.value })} error={err('firstName')} />
                        <TextField label="Last name" autoComplete="family-name" value={account.lastName} onChange={(e) => set({ lastName: e.target.value })} error={err('lastName')} />
                      </div>
                    </>
                  )}
                  <TextField label="Password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={account.password} onChange={(e) => set({ password: e.target.value })} error={err('password')} />
                  {mode === 'signup' && (
                    <TextField label="Confirm password" type="password" autoComplete="new-password" value={account.passwordConfirm} onChange={(e) => set({ passwordConfirm: e.target.value })} error={err('passwordConfirm')} />
                  )}
                </fieldset>
              )}

              <fieldset className="flex flex-col gap-4">
                <legend className="sr-only">Birth data</legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField label="Date of birth" type="date" value={birth.birthDate} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setBirth({ ...birth, birthDate: e.target.value })} error={err('birthDate')} />
                  <TextField label="Time of birth" type="time" value={birth.birthTime} onChange={(e) => setBirth({ ...birth, birthTime: e.target.value })} error={err('birthTime')} />
                </div>
                <PlaceCombobox value={birth.place} onChange={(place) => setBirth({ ...birth, place })} error={err('placeId')} />
              </fieldset>

              {mode === 'signup' && (
                <div className="flex flex-col gap-1">
                  <label className="flex min-h-11 items-start gap-3 text-sm text-slate-300">
                    <input type="checkbox" checked={account.acceptTerms} onChange={(e) => set({ acceptTerms: e.target.checked })} className="mt-0.5 size-5 shrink-0 accent-violet-500" />
                    <span>
                      I accept the <a href="/terms" target="_blank" className="text-violet-300 underline">terms</a> and the{' '}
                      <a href="/privacy" target="_blank" className="text-violet-300 underline">privacy policy</a>.
                    </span>
                  </label>
                  <FieldError error={err('acceptTerms')} />
                </div>
              )}

              {mode === 'login' && (
                <button type="button" onClick={() => (setMode('signup'), setNotice(''), setErrors({}))} className="min-h-11 self-start text-sm text-violet-300 underline">
                  New here? Create an account
                </button>
              )}

              <button type="submit" disabled={busy} className="min-h-12 rounded-full bg-violet-500 px-6 font-medium text-white hover:bg-violet-400 disabled:opacity-60">
                {busy ? 'Opening payment…' : `Pay ${formatPrice(currencyForPhone(phone))}`}
              </button>
            </form>
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}
