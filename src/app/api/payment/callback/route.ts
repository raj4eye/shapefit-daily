/**
 * GET /api/payment/callback
 * Browser redirect from payment gateway after success/fail/cancel.
 * Verifies payment and redirects to the appropriate page.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { sslCommerz } from '@/lib/payment/sslcommerz';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const txnId = searchParams.get('txn');
  const status = searchParams.get('status');

  if (!txnId) {
    return NextResponse.redirect(new URL('/shop?error=invalid', req.url));
  }

  if (status === 'fail' || status === 'cancel') {
    await prisma.transaction.update({
      where: { id: txnId },
      data: { status: status === 'fail' ? 'failed' : 'pending' },
    });
    return NextResponse.redirect(new URL('/shop?error=cancelled', req.url));
  }

  // Verify with SSLCommerz (success callback also includes form data for POST)
  const txn = await prisma.transaction.findUnique({ where: { id: txnId } });
  if (!txn) {
    return NextResponse.redirect(new URL('/shop?error=notfound', req.url));
  }

  if (txn.status === 'paid') {
    return NextResponse.redirect(new URL('/play?payment=success', req.url));
  }

  // For card payments that aren't confirmed via IPN yet — check status
  return NextResponse.redirect(new URL('/shop?payment=pending', req.url));
}

export async function POST(req: NextRequest) {
  // SSLCommerz sends POST to success_url with form data
  const text = await req.text();
  const body = Object.fromEntries(new URLSearchParams(text));
  const txnId = body.tran_id;

  if (!txnId) return NextResponse.redirect(new URL('/shop', req.url));

  const txn = await prisma.transaction.findUnique({ where: { id: txnId } });
  if (!txn || txn.status === 'paid') {
    return NextResponse.redirect(new URL('/play?payment=success', req.url));
  }

  const verified = await sslCommerz.verifyPayment({
    transactionId: txnId,
    gatewayData: body,
  });

  if (verified.success) {
    const isUnlimited = txn.playsGranted >= 999;
    await prisma.$transaction([
      prisma.transaction.update({ where: { id: txnId }, data: { status: 'paid' } }),
      prisma.user.update({
        where: { id: txn.userId },
        data: isUnlimited
          ? { playsRemaining: 999 }
          : { playsRemaining: { increment: txn.playsGranted } },
      }),
    ]);
    return NextResponse.redirect(new URL('/play?payment=success', req.url));
  }

  return NextResponse.redirect(new URL('/shop?error=verification_failed', req.url));
}
