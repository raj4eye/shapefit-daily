/**
 * GET /api/payment/status?txn=<transactionId>
 * Client polling endpoint to check transaction status.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/options';
import { prisma } from '@/lib/db/prisma';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string })?.id;

  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const txnId = req.nextUrl.searchParams.get('txn');
  if (!txnId) {
    return NextResponse.json({ error: 'Missing txn' }, { status: 400 });
  }

  const txn = await prisma.transaction.findUnique({
    where: { id: txnId, userId },
    select: { status: true, playsGranted: true, packType: true },
  });

  if (!txn) {
    return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { playsRemaining: true },
  });

  return NextResponse.json({
    status: txn.status,
    playsGranted: txn.playsGranted,
    playsRemaining: user?.playsRemaining ?? 0,
  });
}
