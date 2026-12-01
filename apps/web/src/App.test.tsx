import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { App } from './App.tsx';

it('renders the heading and the main call to action', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: 'AI Horoscope' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Get my birth chart' })).toBeInTheDocument();
});
