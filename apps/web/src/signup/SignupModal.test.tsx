import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COUNTRIES, MILAN, mockApi } from '../test-fetch.ts';
import { SignupModal } from './SignupModal.tsx';

const ME = { id: 'u1', email: 'ana@example.com', phone: '+5511987654321', firstName: 'Ana', lastName: 'Rossi' };

beforeEach(() => sessionStorage.clear());
afterEach(() => vi.unstubAllGlobals());

function open() {
  const redirect = vi.fn();
  render(<SignupModal open onClose={() => {}} redirect={redirect} />);
  return redirect;
}

async function fillBirth() {
  await userEvent.type(screen.getByLabelText('Date of birth'), '1990-07-15');
  await userEvent.type(screen.getByLabelText('Time of birth'), '14:30');
  await userEvent.type(screen.getByLabelText('Place of birth'), 'milano');
  await userEvent.click(await screen.findByRole('option', { name: 'Milan, Lombardy, Italy' }, { timeout: 2000 }));
}

async function fillAccount(email = 'ana@example.com') {
  await userEvent.type(screen.getByLabelText('Email'), email);
  await userEvent.type(screen.getByLabelText('Confirm email'), email);
  await userEvent.selectOptions(await screen.findByLabelText('Country code'), 'IT');
  await userEvent.type(screen.getByLabelText('Phone (WhatsApp)'), '3401234567');
  await userEvent.type(screen.getByLabelText('First name'), 'Ana');
  await userEvent.type(screen.getByLabelText('Last name'), 'Rossi');
  await userEvent.type(screen.getByLabelText('Password'), 'correct horse');
  await userEvent.type(screen.getByLabelText('Confirm password'), 'correct horse');
  await userEvent.click(screen.getByRole('checkbox'));
}

const routes = {
  'GET /me': { status: 401 },
  'GET /countries': { body: COUNTRIES },
  'GET /places': { body: [MILAN] },
  'POST /auth/signup': { status: 201, body: ME },
  'POST /auth/login': { body: ME },
  'POST /orders': { status: 201, body: { orderId: 'o1', checkoutUrl: 'https://checkout.stripe.test/o1' } },
};

describe('SignupModal', () => {
  it('signs up, creates the order and redirects to Stripe', async () => {
    const calls = mockApi(routes);
    const redirect = open();
    await fillAccount();
    await fillBirth();
    expect(screen.getByRole('button', { name: 'Pay €5' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Pay €5' }));

    await waitFor(() => expect(redirect).toHaveBeenCalledWith('https://checkout.stripe.test/o1'));
    const posts = calls.filter((c) => c.key.startsWith('POST'));
    expect(posts.map((c) => c.key)).toEqual(['POST /auth/signup', 'POST /orders']);
    expect(posts[0]!.body).toMatchObject({ email: 'ana@example.com', phone: '+393401234567', acceptTerms: true });
    expect(posts[1]!.body).toEqual({ birthDate: '1990-07-15', birthTime: '14:30', placeId: MILAN.id });
    expect(JSON.parse(sessionStorage.getItem('signup-birth')!).place.id).toBe(MILAN.id);
  });

  it('shows field errors and sends nothing when the form is incomplete', async () => {
    const calls = mockApi(routes);
    open();
    await userEvent.click(screen.getByRole('button', { name: /^Pay/ }));
    expect(await screen.findAllByText('Invalid email')).toHaveLength(2); // email and confirmation
    expect(screen.getByText('You must accept the terms')).toBeInTheDocument();
    expect(screen.getByText('Pick a place from the list')).toBeInTheDocument();
    expect(calls.filter((c) => c.key.startsWith('POST'))).toEqual([]);
  });

  it('switches to the log-in form when the email is already registered', async () => {
    const calls = mockApi({ ...routes, 'POST /auth/signup': { status: 409, body: { error: 'Email already registered' } } });
    const redirect = open();
    await fillAccount();
    await fillBirth();
    await userEvent.click(screen.getByRole('button', { name: 'Pay €5' }));

    expect(await screen.findByText('This email already has an account. Log in to continue.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Confirm email')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveValue('ana@example.com');

    await userEvent.click(screen.getByRole('button', { name: 'Pay €5' }));
    await waitFor(() => expect(redirect).toHaveBeenCalled());
    expect(calls.filter((c) => c.key.startsWith('POST')).map((c) => c.key)).toEqual(['POST /auth/signup', 'POST /auth/login', 'POST /orders']);

    await userEvent.click(screen.getByRole('button', { name: 'New here? Create an account' }));
    expect(screen.getByLabelText('Confirm email')).toBeInTheDocument();
  });

  it('asks a logged-in user for birth data only and prices by their phone', async () => {
    const calls = mockApi({ ...routes, 'GET /me': { body: ME } });
    const redirect = open();
    expect(await screen.findByRole('button', { name: 'Pay R$29,90' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
    await fillBirth();
    await userEvent.click(screen.getByRole('button', { name: 'Pay R$29,90' }));
    await waitFor(() => expect(redirect).toHaveBeenCalled());
    expect(calls.filter((c) => c.key.startsWith('POST')).map((c) => c.key)).toEqual(['POST /orders']);
  });

  it('shows server field errors from the order request', async () => {
    mockApi({ ...routes, 'GET /me': { body: ME }, 'POST /orders': { status: 400, body: { error: 'Invalid input', fields: { placeId: ['Pick a place from the list'] } } } });
    open();
    await screen.findByRole('button', { name: 'Pay R$29,90' });
    await fillBirth();
    await userEvent.click(screen.getByRole('button', { name: 'Pay R$29,90' }));
    expect(await screen.findByText('Pick a place from the list')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pay R$29,90' })).toBeEnabled();
  });

  it('restores birth data saved before a cancelled payment', async () => {
    sessionStorage.setItem('signup-birth', JSON.stringify({ birthDate: '1990-07-15', birthTime: '14:30', place: MILAN }));
    mockApi(routes);
    open();
    expect(screen.getByLabelText('Date of birth')).toHaveValue('1990-07-15');
    expect(screen.getByLabelText('Place of birth')).toHaveValue('Milan, Lombardy, Italy');
  });
});
