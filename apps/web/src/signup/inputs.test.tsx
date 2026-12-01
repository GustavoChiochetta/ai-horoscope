import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Place } from '../api.ts';
import { COUNTRIES, MILAN, mockApi } from '../test-fetch.ts';
import { browserRegion, PhoneInput } from './PhoneInput.tsx';
import { PlaceCombobox, placeLabel } from './PlaceCombobox.tsx';

afterEach(() => vi.unstubAllGlobals());

describe('PhoneInput', () => {
  it('builds an E.164 number from the country and the typed digits', async () => {
    const onChange = vi.fn();
    render(<PhoneInput countries={COUNTRIES} onChange={onChange} />);
    await userEvent.selectOptions(screen.getByLabelText('Country code'), 'IT');
    await userEvent.type(screen.getByLabelText('Phone (WhatsApp)'), '340 123-4567');
    expect(onChange).toHaveBeenLastCalledWith('+393401234567');
    await userEvent.selectOptions(screen.getByLabelText('Country code'), 'BR');
    expect(onChange).toHaveBeenLastCalledWith('+553401234567');
  });

  it('reads the default country from the browser language', () => {
    expect(browserRegion('pt-BR')).toBe('BR');
    expect(browserRegion('it-IT')).toBe('IT');
    expect(browserRegion('en')).toBeUndefined();
  });
});

function Harness() {
  const [place, setPlace] = useState<Place | null>(null);
  return (
    <>
      <PlaceCombobox value={place} onChange={setPlace} error={place ? undefined : 'Pick a place'} />
      <output>{place?.timezone}</output>
    </>
  );
}

describe('PlaceCombobox', () => {
  it('searches as you type and selects with the keyboard', async () => {
    const calls = mockApi({ 'GET /places': { body: [MILAN] } });
    render(<Harness />);
    const input = screen.getByLabelText('Place of birth');

    await userEvent.type(input, 'm');
    expect(calls).toEqual([]); // fewer than 2 letters: no request

    await userEvent.type(input, 'ilano');
    const option = await screen.findByRole('option', { name: 'Milan, Lombardy, Italy' }, { timeout: 2000 });
    expect(option.className).toMatch(/min-h-11/);
    expect(calls.at(-1)!.key).toBe('GET /places?q=milano');

    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(screen.getByText('Europe/Rome')).toBeInTheDocument();
    expect(input).toHaveValue('Milan, Lombardy, Italy');
  });

  it('labels places without a region', () => {
    expect(placeLabel({ ...MILAN, region: null })).toBe('Milan, Italy');
    expect(placeLabel(null)).toBe('');
  });
});
