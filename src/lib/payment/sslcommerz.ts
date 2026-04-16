/**
 * SSLCommerz Payment Gateway integration.
 * Covers: bKash, Nagad, Rocket, Visa/MC, net banking — all via one API.
 * Docs: https://developer.sslcommerz.com/doc/v4/
 */

import type {
  PaymentService,
  InitiatePaymentParams,
  InitiatePaymentResult,
  VerifyPaymentParams,
  VerifyPaymentResult,
} from './interface';

const STORE_ID = process.env.SSLCOMMERZ_STORE_ID!;
const STORE_PASSWORD = process.env.SSLCOMMERZ_STORE_PASSWORD!;
const IS_SANDBOX = process.env.SSLCOMMERZ_IS_SANDBOX !== 'false';

const BASE_URL = IS_SANDBOX
  ? 'https://sandbox.sslcommerz.com'
  : 'https://securepay.sslcommerz.com';

export class SSLCommerzService implements PaymentService {
  async initiatePayment(params: InitiatePaymentParams): Promise<InitiatePaymentResult> {
    const formData = new URLSearchParams({
      store_id:        STORE_ID,
      store_passwd:    STORE_PASSWORD,
      total_amount:    params.amountBdt.toString(),
      currency:        'BDT',
      tran_id:         params.transactionId,
      success_url:     params.successUrl,
      fail_url:        params.failUrl,
      cancel_url:      params.cancelUrl,
      ipn_url:         `${process.env.NEXT_PUBLIC_APP_URL}/api/payment/webhook`,
      cus_name:        params.customerName,
      cus_email:       params.customerEmail,
      cus_phone:       params.customerPhone,
      cus_add1:        'Dhaka',
      cus_city:        'Dhaka',
      cus_country:     'Bangladesh',
      product_name:    `ShapeFit Play Pack`,
      product_category:'Games',
      product_profile: 'general',
      shipping_method: 'NO',
    });

    const res = await fetch(`${BASE_URL}/gwprocess/v4/api.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: formData,
    });

    if (!res.ok) {
      throw new Error(`SSLCommerz initiation failed: ${res.status}`);
    }

    const data = await res.json();

    if (data.status !== 'SUCCESS') {
      throw new Error(`SSLCommerz error: ${data.failedreason ?? data.status}`);
    }

    return {
      redirectUrl: data.GatewayPageURL,
      gatewayTxnId: data.sessionkey,
    };
  }

  async verifyPayment(params: VerifyPaymentParams): Promise<VerifyPaymentResult> {
    const { val_id } = params.gatewayData as { val_id?: string };

    if (!val_id) {
      return { success: false };
    }

    const res = await fetch(
      `${BASE_URL}/validator/api/validationserverAPI.php?val_id=${val_id}&store_id=${STORE_ID}&store_passwd=${STORE_PASSWORD}&format=json`,
    );

    if (!res.ok) {
      return { success: false };
    }

    const data = await res.json();

    const success =
      data.status === 'VALID' || data.status === 'VALIDATED';

    return {
      success,
      gatewayTxnId: data.bank_tran_id ?? val_id,
      amountPaid: success ? Number(data.amount) : undefined,
    };
  }
}

export const sslCommerz = new SSLCommerzService();
