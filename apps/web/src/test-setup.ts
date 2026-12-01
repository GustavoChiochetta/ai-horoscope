import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Vitest globals are off, so Testing Library's automatic cleanup does not run.
afterEach(cleanup);

// jsdom has no ResizeObserver; Headless UI's Dialog and Combobox need one.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
