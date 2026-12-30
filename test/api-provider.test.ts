import { expect, it } from 'vitest';
import { apiProvider } from '../src/worker/payments';

it('keeps a named payment method and refuses built-in or odd names', () => {
  expect(apiProvider('EcoCash')).toBe('ecocash');
  expect(apiProvider(undefined)).toBe('api');
  expect(apiProvider('stripe')).toBe('api');
  expect(apiProvider('<script>')).toBe('api');
  expect(apiProvider('x'.repeat(25))).toBe('api');
});
