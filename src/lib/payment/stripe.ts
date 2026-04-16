/**
 * Stripe Payment Gateway integration.
 * Used for international cards, Google Pay, Apple Pay.
 */

import type {
  PaymentService,
  InitiatePaymentParams,
  InitiatePaymentResult,
  VerifyPaymentParams,
  VerifyPaymentResult,
} from './interface';

const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY!;

export class StripeService implements PaymentService {
  async initiatePayment(params: InitiatePaymentParams): Promise<InitiatePaymentResult> {
    // Create a Stripe Checkout Session
    const body = new URLSearchParams({
      'payment_method_types[]':         'card',
      'line_items[0][price_data][currency]':              'usd',
      'line_items[0][price_data][unit_amount]':           String(Math.round(params.amountUsd * 100)),
      'line_items[0][price_data][product_data][name]':   'ShapeFit Play Pack',
      'line_items[0][price_data][product_data][description]': `Pack: ${params.pack}`,
      'line_items[0][quantity]':                          '1',
      'mode':                                             'payment',
      'success_url':                                      params.successUrl + '?session_id={CHECKOUT_SESSION_ID}',
      'cancel_url':                                       params.cancelUrl,
      'client_reference_id':                              params.transactionId,
      'customer_email':                                   params.customerEmail,
      'metadata[transaction_id]':                         params.transactionId,
      'metadata[user_id]':                                params.userId,
    });

    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${STRIPE_SECRET_KEY}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(`Stripe error: ${err.error?.message ?? res.status}`);
    }

    const session = await res.json();

    return {
      redirectUrl: session.url,
      gatewayTxnId: session.id,
    };
  }

  async verifyPayment(params: VerifyPaymentParams): Promise<VerifyPaymentResult> {
    const sessionId = params.gatewayData['stripe_session_id'] as string | undefined;
    if (!sessionId) return { success: false };

    const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${sessionId}`, {
      headers: { Authorization: `Bearer ${STRIPE_SECRET_KEY}` },
    });

    if (!res.ok) return { success: false };

    const session = await res.json();
    const success = session.payment_status === 'paid';

    return {
      success,
      gatewayTxnId: session.payment_intent as string,
      amountPaid: success ? Math.round(session.amount_total / 100) : undefined,
    };
  }
}

export const stripeService = new StripeService();
