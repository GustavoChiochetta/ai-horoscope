import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App.tsx';
import { api, ApiError } from './api.ts';
import { mockApi } from './test-fetch.ts';

const at = (pathname: string, search = '') => render(<App location={{ pathname, search }} />);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('App routes', () => {
  it('renders the landing page with the call to action and the GeoNames credit', () => {
    mockApi({ 'GET /me': { status: 401 } });
    at('/');
    expect(screen.getByRole('heading', { name: 'AI Horoscope' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Get my birth chart' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'GeoNames' })).toHaveAttribute('href', 'https://www.geonames.org/');
  });

  it('falls back to the landing page for unknown paths', () => {
    at('/nope');
    expect(screen.getByRole('heading', { name: 'AI Horoscope' })).toBeInTheDocument();
  });

  it.each([
    ['/privacy', 'Privacy policy'],
    ['/terms', 'Terms of service'],
    ['/checkout/cancel', 'Payment not completed'],
  ])('renders %s', (path, heading) => {
    at(path);
    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
  });

  it('opens the modal straight away when retrying', async () => {
    mockApi({ 'GET /me': { status: 401 }, 'GET /countries': { body: [] } });
    at('/', '?retry=1');
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });
});

describe('checkout success page', () => {
  it('shows "being prepared" once the order is paid', async () => {
    mockApi({ 'GET /orders/o1': { body: { id: 'o1', status: 'paid', placeLabel: 'Milan' } } });
    at('/checkout/success', '?order=o1');
    expect(await screen.findByRole('heading', { name: 'Payment received' })).toBeInTheDocument();
  });

  it('keeps polling while the payment is pending', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let status = 'pending';
    const calls = mockApi({ 'GET /orders/o1': () => ({ body: { id: 'o1', status, placeLabel: 'Milan' } }) });
    at('/checkout/success', '?order=o1');
    expect(await screen.findByRole('heading', { name: 'Waiting for your payment' })).toBeInTheDocument();
    status = 'paid';
    await vi.advanceTimersByTimeAsync(3000);
    expect(await screen.findByRole('heading', { name: 'Payment received' })).toBeInTheDocument();
    expect(calls.length).toBe(2);
  });

  it('offers a retry when the payment failed', async () => {
    mockApi({ 'GET /orders/o1': { body: { id: 'o1', status: 'failed', placeLabel: 'Milan' } } });
    at('/checkout/success', '?order=o1');
    expect(await screen.findByRole('link', { name: 'Try again' })).toHaveAttribute('href', '/?retry=1');
  });
});

describe('api client', () => {
  it('throws ApiError with status and field errors', async () => {
    mockApi({ 'POST /orders': { status: 400, body: { error: 'Invalid input', fields: { placeId: ['Pick a place'] } } } });
    const error = await api.post('/orders', {}).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, message: 'Invalid input', fields: { placeId: ['Pick a place'] } });
  });

  it('handles empty 204 replies', async () => {
    mockApi({ 'POST /auth/logout': { status: 204 } });
    expect(await api.post('/auth/logout')).toBeNull();
  });
});
