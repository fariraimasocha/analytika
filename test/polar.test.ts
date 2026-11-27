import { describe, expect, it } from 'vitest';
import { polarPaymentInput } from '../src/worker/polar';

describe('Polar orders', () => {
  const order = {
    id: 'ord_1',
    total_amount: 1180, // net 1000 + tax 180
    net_amount: 1000,
    currency: 'eur',
    billing_reason: 'purchase',
    customer_id: 'cus_1',
    subscription_id: null,
    checkout_id: 'chk_1',
    product_id: 'prod_1',
    metadata: {},
    customer: { id: 'cus_1', email: 'Jane@Example.com', name: 'Jane', metadata: {} },
  };

  it('records the total charged, upper-cased currency and the customer', () => {
    expect(polarPaymentInput(order, 5)).toMatchObject({
      id: 'ord_1',
      provider: 'polar',
      ts: 5,
      amount: 1180,
      currency: 'EUR',
      customerId: 'cus_1',
      email: 'jane@example.com',
      checkoutId: 'chk_1',
      renewal: false,
      visitorId: null,
    });
  });

  it('reads the visitor from checkout metadata or the reference_id the script puts on checkout links', () => {
    expect(polarPaymentInput({ ...order, metadata: { ml_visitor_id: 'v1', ml_session_id: 's1' } }, 0)).toMatchObject({ visitorId: 'v1', sessionId: 's1' });
    expect(polarPaymentInput({ ...order, metadata: { reference_id: 'ml_v2__s2' } }, 0)).toMatchObject({ visitorId: 'v2', sessionId: 's2' });
    // A site's own reference_id isn't a visitor.
    expect(polarPaymentInput({ ...order, metadata: { reference_id: 'order-778' } }, 0).visitorId).toBeNull();
  });

  it('marks subscription cycles as renewals, not the first payment', () => {
    expect(polarPaymentInput({ ...order, billing_reason: 'subscription_create' }, 0).renewal).toBe(false);
    expect(polarPaymentInput({ ...order, billing_reason: 'subscription_cycle' }, 0).renewal).toBe(true);
    expect(polarPaymentInput({ ...order, billing_reason: 'subscription_meter_cycle' }, 0).renewal).toBe(true);
  });
});
