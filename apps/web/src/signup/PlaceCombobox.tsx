import { useEffect, useState } from 'react';
import { Combobox, ComboboxInput, ComboboxOption, ComboboxOptions, Field, Label } from '@headlessui/react';
import { api, type Place } from '../api.ts';
import { FieldError, inputClass } from './fields.tsx';

export const placeLabel = (p: Place | null) => (p ? [p.name, p.region, p.country].filter(Boolean).join(', ') : '');

const DEBOUNCE_MS = 250;

/** Searchable birth-place picker backed by GET /places. */
export function PlaceCombobox({ value, onChange, error }: { value: Place | null; onChange: (p: Place | null) => void; error?: string }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);

  useEffect(() => {
    if (query.trim().length < 2) return setResults([]);
    let cancelled = false; // ignore answers to older keystrokes
    const timer = setTimeout(async () => {
      const places = await api.get<Place[]>(`/places?q=${encodeURIComponent(query)}`).catch(() => []);
      if (!cancelled) setResults(places);
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <Field className="relative flex flex-col gap-1">
      <Label className="text-sm font-medium text-slate-200">Place of birth</Label>
      <Combobox value={value} onChange={onChange} onClose={() => setQuery('')}>
        <ComboboxInput
          className={inputClass}
          displayValue={placeLabel}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Start typing a city"
          autoComplete="off"
          aria-invalid={error ? true : undefined}
        />
        <ComboboxOptions className="absolute top-full z-10 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-slate-700 bg-slate-900 py-1 shadow-lg empty:invisible">
          {results.map((p) => (
            <ComboboxOption key={p.id} value={p} className="flex min-h-11 cursor-pointer items-center px-3 text-left data-focus:bg-violet-500/30">
              {placeLabel(p)}
            </ComboboxOption>
          ))}
        </ComboboxOptions>
      </Combobox>
      <FieldError error={error} />
    </Field>
  );
}
