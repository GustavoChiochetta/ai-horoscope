import { useId, useState } from 'react';
import type { Country } from '../api.ts';
import { controlClass, FieldError, inputClass } from './fields.tsx';

/** Region of the browser language, e.g. "pt-BR" → "BR". Used as the default country. */
export const browserRegion = (language = navigator.language) => language.split('-')[1]?.toUpperCase();

/** Country picker + national number. Emits an E.164 string ("+393401234567") on every change. */
export function PhoneInput({ countries, onChange, error }: { countries: Country[]; onChange: (e164: string) => void; error?: string }) {
  const id = useId();
  const [code, setCode] = useState(() => browserRegion() ?? 'IT');
  const [number, setNumber] = useState('');
  // The browser's region may not be in the list (or the list may still be loading): fall back to Italy.
  const country = countries.find((c) => c.code === code) ?? countries.find((c) => c.code === 'IT');
  const emit = (dialCode: string | undefined, digits: string) => onChange(`+${dialCode ?? ''}${digits.replace(/\D/g, '')}`);

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-slate-200">Phone (WhatsApp)</label>
      <div className="flex gap-2">
        <select
          aria-label="Country code"
          value={country?.code ?? ''}
          onChange={(e) => {
            setCode(e.target.value);
            emit(countries.find((c) => c.code === e.target.value)?.dialCode, number);
          }}
          className={`${controlClass} w-28 shrink-0`}
        >
          {countries.map((c) => (
            <option key={c.code} value={c.code}>{`+${c.dialCode} ${c.name}`}</option>
          ))}
        </select>
        <input
          id={id}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          value={number}
          aria-invalid={error ? true : undefined}
          onChange={(e) => {
            setNumber(e.target.value);
            emit(country?.dialCode, e.target.value);
          }}
          className={inputClass}
        />
      </div>
      <FieldError error={error} />
    </div>
  );
}
