/** Pure calculation for the fictional ContosoShip v2 contract. */
export function quoteDelivery(subtotalCents, mode = 'standard') {
  if (!Number.isSafeInteger(subtotalCents) || subtotalCents < 0) {
    throw new TypeError('subtotalCents must be a non-negative safe integer');
  }
  if (mode !== 'standard') {
    throw new RangeError('Only standard delivery is supported in v2');
  }

  const shippingCents = subtotalCents < 8000 ? 490 : 0;
  return {
    subtotalCents,
    shippingCents,
    totalCents: subtotalCents + shippingCents,
    currency: 'EUR',
  };
}
