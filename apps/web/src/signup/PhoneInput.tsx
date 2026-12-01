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
  const country = countries.find((c) => c.code === code) ?? countries.find((c) => c.code === 'IT');

  const emit = (nextCode: string, nextNumber: string) => {
    const dial = countries.find((c) => c.code === nextCode)?.dialCode ?? country?.dialCode ?? '';
    onChange(`+${dial}${nextNumber.replace(/\D/g, '')}`);
  };

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-slate-200">Phone (WhatsApp)</label>
      <div className="flex gap-2">
        <select
          aria-label="Country code"
          value={country?.code ?? ''}
          onChange={(e) => {
            setCode(e.target.value);
            emit(e.target.value, number);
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
            emit(code, e.target.value);
          }}
          className={inputClass}
        />
      </div>
      <FieldError error={error} />
    </div>
  );
}
