/**
 * POST /api/payment/initiate
 * Creates a pending transaction and returns a payment gateway redirect URL.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/options';
import { prisma } from '@/lib/db/prisma';
import { sslCommerz } from '@/lib/payment/sslcommerz';
import { stripeService } from '@/lib/payment/stripe';
import { PACKS, PLAYS_BY_PACK } from '@/types/game';
import type { PackType, PaymentMethod } from '@/types/game';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string })?.id;

  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { pack, method } = (await req.json()) as {
    pack: PackType;
    method: PaymentMethod;
  };

  const packInfo = PACKS.find((p) => p.id === pack);
  if (!packInfo) {
    return NextResponse.json({ error: 'Invalid pack' }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, email: true, phone: true },
  });

  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  // Create pending transaction
  const transaction = await prisma.transaction.create({
    data: {
      userId,
      amountBdt: packInfo.priceBdt,
      amountUsd: Math.round(packInfo.priceUsd * 100), // in cents
      paymentMethod: method,
      packType: pack,
      playsGranted: PLAYS_BY_PACK[pack],
      status: 'pending',
    },
  });

  const successUrl = `${APP_URL}/api/payment/callback?txn=${transaction.id}&status=success`;
  const failUrl    = `${APP_URL}/api/payment/callback?txn=${transaction.id}&status=fail`;
  const cancelUrl  = `${APP_URL}/shop`;

  const params = {
    userId,
    pack,
    amountBdt: packInfo.priceBdt,
    amountUsd: packInfo.priceUsd,
    transactionId: transaction.id,
    successUrl,
    failUrl,
    cancelUrl,
    customerName:  user.name ?? 'ShapeFit User',
    customerEmail: user.email ?? `${userId}@shapefit.app`,
    customerPhone: user.phone ?? '01700000000',
  };

  try {
    let result;
    if (method === 'stripe') {
      result = await stripeService.initiatePayment(params);
    } else {
      result = await sslCommerz.initiatePayment(params);
    }

    // Store gateway txn id
    if (result.gatewayTxnId) {
      await prisma.transaction.update({
        where: { id: transaction.id },
        data: { gatewayTxnId: result.gatewayTxnId },
      });
    }

    return NextResponse.json({ redirectUrl: result.redirectUrl });
  } catch (err) {
    // Mark transaction as failed
    await prisma.transaction.update({
      where: { id: transaction.id },
      data: { status: 'failed' },
    });

    const message = err instanceof Error ? err.message : 'Payment initiation failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
