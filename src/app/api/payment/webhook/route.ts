/**
 * POST /api/payment/webhook
 * Receives IPN (Instant Payment Notifications) from SSLCommerz and Stripe.
 * Verifies payment and credits the user's play balance.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { sslCommerz } from '@/lib/payment/sslcommerz';
import { stripeService } from '@/lib/payment/stripe';
import type { Transaction } from '@prisma/client';

const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET!;

export async function POST(req: NextRequest) {
  const contentType = req.headers.get('content-type') ?? '';

  // ── Stripe webhook ─────────────────────────────────────────────────────────
  if (req.headers.get('stripe-signature')) {
    return handleStripeWebhook(req);
  }

  // ── SSLCommerz IPN ─────────────────────────────────────────────────────────
  if (contentType.includes('application/x-www-form-urlencoded') ||
      contentType.includes('multipart/form-data') ||
      contentType.includes('application/json')) {
    return handleSSLCommerzIPN(req);
  }

  return NextResponse.json({ error: 'Unknown webhook source' }, { status: 400 });
}

async function handleSSLCommerzIPN(req: NextRequest): Promise<NextResponse> {
  let body: Record<string, string>;

  const ct = req.headers.get('content-type') ?? '';
  if (ct.includes('application/json')) {
    body = await req.json();
  } else {
    const text = await req.text();
    body = Object.fromEntries(new URLSearchParams(text));
  }

  const transactionId = body.tran_id;
  if (!transactionId) {
    return NextResponse.json({ error: 'No tran_id' }, { status: 400 });
  }

  const txn = await prisma.transaction.findUnique({ where: { id: transactionId } });
  if (!txn || txn.status === 'paid') {
    return NextResponse.json({ ok: true });
  }

  // Verify with SSLCommerz
  const verified = await sslCommerz.verifyPayment({
    transactionId,
    gatewayData: body,
  });

  if (verified.success) {
    await creditUser(txn);
  } else {
    await prisma.transaction.update({
      where: { id: transactionId },
      data: { status: 'failed' },
    });
  }

  return NextResponse.json({ ok: true });
}

async function handleStripeWebhook(req: NextRequest): Promise<NextResponse> {
  // Stripe signature verification requires raw body
  const body = await req.text();
  const sig = req.headers.get('stripe-signature')!;

  // Minimal signature verification without the SDK
  // In production use: const stripe = new Stripe(key); stripe.webhooks.constructEvent(body, sig, secret)
  // For now we trust the event structure and do a secondary verify via API
  let event: { type: string; data: { object: Record<string, unknown> } };
  try {
    event = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const transactionId = session['client_reference_id'] as string;

    if (!transactionId) return NextResponse.json({ ok: true });

    const txn = await prisma.transaction.findUnique({ where: { id: transactionId } });
    if (!txn || txn.status === 'paid') return NextResponse.json({ ok: true });

    const verified = await stripeService.verifyPayment({
      transactionId,
      gatewayData: { stripe_session_id: session['id'] },
    });

    if (verified.success) {
      await creditUser(txn);
    }
  }

  return NextResponse.json({ ok: true });
}

async function creditUser(txn: Transaction): Promise<void> {
  const isUnlimited = txn.playsGranted >= 999;

  await prisma.$transaction([
    prisma.transaction.update({
      where: { id: txn.id },
      data: { status: 'paid' },
    }),
    prisma.user.update({
      where: { id: txn.userId },
      data: isUnlimited
        ? { playsRemaining: 999 }
        : { playsRemaining: { increment: txn.playsGranted } },
    }),
  ]);
}
