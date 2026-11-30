import assert from 'node:assert/strict';
import test from 'node:test';
import { quoteDelivery } from '../src/delivery.mjs';

for (const [subtotalCents, shippingCents] of [[6000, 490], [7999, 490], [8000, 0], [8001, 0]]) {
  test(`given subtotal ${subtotalCents} when quoting then shipping is ${shippingCents}`, () => {
    assert.deepEqual(quoteDelivery(subtotalCents), {
      subtotalCents,
      shippingCents,
      totalCents: subtotalCents + shippingCents,
      currency: 'EUR',
    });
  });
}

for (const mode of ['express', 'priority']) {
  test(`given unsupported ${mode} when quoting then it is rejected`, () => {
    assert.throws(() => quoteDelivery(6000, mode), /Only standard/);
  });
}

for (const amount of [-1, 1.5, '6000', NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
  test(`given invalid amount ${String(amount)} when quoting then it is rejected`, () => {
    assert.throws(() => quoteDelivery(amount), /non-negative safe integer/);
  });
}
