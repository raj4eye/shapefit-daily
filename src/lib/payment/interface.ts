/**
 * Abstract PaymentService interface.
 * All gateways (SSLCommerz, Stripe) implement this contract.
 */

import type { PackType } from '@/types/game';

export interface InitiatePaymentParams {
  userId: string;
  pack: PackType;
  amountBdt: number;
  amountUsd: number;
  transactionId: string;
  successUrl: string;
  failUrl: string;
  cancelUrl: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
}

export interface InitiatePaymentResult {
  redirectUrl: string;
  gatewayTxnId?: string;
}

export interface VerifyPaymentParams {
  transactionId: string;
  gatewayData: Record<string, unknown>;
}

export interface VerifyPaymentResult {
  success: boolean;
  gatewayTxnId?: string;
  amountPaid?: number;
}

export interface PaymentService {
  initiatePayment(params: InitiatePaymentParams): Promise<InitiatePaymentResult>;
  verifyPayment(params: VerifyPaymentParams): Promise<VerifyPaymentResult>;
}
