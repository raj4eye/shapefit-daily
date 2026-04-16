/**
 * GET /api/user/profile
 * Returns the authenticated user's profile + stats.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, ensureDailyReset } from '@/lib/auth/options';
import { prisma } from '@/lib/db/prisma';

export async function GET(_req: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string })?.id;

  if (!userId) {
    return NextResponse.json(null, { status: 401 });
  }

  await ensureDailyReset(userId);

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      games: {
        where: { solved: true },
        select: { timeMs: true, hintsUsed: true, startedAt: true },
        orderBy: { startedAt: 'desc' },
      },
    },
  });

  if (!user) {
    return NextResponse.json(null, { status: 404 });
  }

  const solvedTimes = user.games.map((g) => g.timeMs ?? 0).filter(Boolean);
  const personalBestMs = solvedTimes.length ? Math.min(...solvedTimes) : null;
  const averageTimeMs = solvedTimes.length
    ? Math.round(solvedTimes.reduce((a, b) => a + b, 0) / solvedTimes.length)
    : null;

  const allGamesCount = await prisma.game.count({ where: { userId } });

  return NextResponse.json({
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    country: user.country,
    playsRemaining: user.playsRemaining,
    hintsRemaining: user.hintsRemaining,
    totalGames: allGamesCount,
    solvedGames: user.games.length,
    personalBestMs,
    averageTimeMs,
    createdAt: user.createdAt,
  });
}
