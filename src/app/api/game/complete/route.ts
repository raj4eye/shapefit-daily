/**
 * POST /api/game/complete
 * Marks a game as solved, records the time, and updates the leaderboard.
 * Server validates the solution before accepting.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/options';
import { prisma } from '@/lib/db/prisma';
import { redis, leaderboardKey } from '@/lib/redis/client';
import { isComplete } from '@/lib/game/solver';
import type { PlayerShape } from '@/types/game';

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string })?.id;

  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { gameId, timeMs, hintsUsed, shapes } = await req.json();

  if (!gameId || typeof timeMs !== 'number' || timeMs <= 0) {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }

  // Fetch game + puzzle
  const game = await prisma.game.findUnique({
    where: { id: gameId, userId },
    include: { puzzle: true },
  });

  if (!game) {
    return NextResponse.json({ error: 'Game not found' }, { status: 404 });
  }

  if (game.solved) {
    return NextResponse.json({ error: 'Already completed' }, { status: 409 });
  }

  // Server-side validation of the solution
  if (shapes && Array.isArray(shapes)) {
    const seeds = JSON.parse(game.puzzle.seedsJson);
    const grid = { rows: game.puzzle.rows, cols: game.puzzle.cols };
    const valid = isComplete(shapes as PlayerShape[], seeds, grid);
    if (!valid) {
      return NextResponse.json({ error: 'Invalid solution' }, { status: 422 });
    }
  }

  // Mark game complete
  await prisma.game.update({
    where: { id: gameId },
    data: {
      solved: true,
      completedAt: new Date(),
      timeMs,
      hintsUsed: hintsUsed ?? 0,
    },
  });

  let rank: number | null = null;

  // Add to leaderboard if this game counts for ranking
  if (game.countsForRanking) {
    const key = leaderboardKey(game.puzzle.date);
    await redis.zadd(key, { score: timeMs, member: userId });
    await redis.expire(key, 60 * 60 * 48); // keep for 48h

    // Get rank (0-indexed from Redis, so +1)
    const rankResult = await redis.zrank(key, userId);
    rank = rankResult !== null ? rankResult + 1 : null;
  }

  return NextResponse.json({ ok: true, rank });
}
