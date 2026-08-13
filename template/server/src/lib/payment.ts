/**
 * Payment gateway seam — deliberately stubbed.
 *
 * `initiatePayment` is the single place a real PSP (Zarinpal, IDPay, Mellat,
 * Stripe, …) drops in. Swap the body for a gateway call and the checkout flow
 * on both sides keeps working: the frontend already redirects to
 * `redirectUrl` and polls the order afterwards.
 */
export type PaymentIntent = {
  provider: string;
  reference: string;
  redirectUrl: string;
  /** True when no real gateway is wired up yet. */
  mocked: boolean;
};

export async function initiatePayment(input: {
  orderId: string;
  orderNumber: string;
  amount: number;
}): Promise<PaymentIntent> {
  const reference = `MOCK-${input.orderNumber}-${Date.now().toString(36).toUpperCase()}`;
  return {
    provider: "mock",
    reference,
    // Points back into the SPA rather than an external gateway, so the
    // template's checkout flow is demonstrable end to end without internet.
    redirectUrl: `/account/orders/${input.orderId}?payment=mock`,
    mocked: true,
  };
}
