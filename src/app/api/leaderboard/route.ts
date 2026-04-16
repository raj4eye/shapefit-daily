/**
 * GET /api/leaderboard?type=daily|alltime&date=YYYY-MM-DD
 * Returns ranked leaderboard entries.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { redis, leaderboardKey } from '@/lib/redis/client';
import { format, toZonedTime } from 'date-fns-tz';
import type { LeaderboardEntry } from '@/types/game';

const LIMIT = 50;

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type') ?? 'daily';
  const dateParam = searchParams.get('date');

  const now = toZonedTime(new Date(), 'Asia/Dhaka');
  const todayStr = dateParam ?? format(now, 'yyyy-MM-dd', { timeZone: 'Asia/Dhaka' });

  if (type === 'daily') {
    return getDailyLeaderboard(todayStr);
  }
  return getAllTimeLeaderboard();
}

async function getDailyLeaderboard(date: string): Promise<NextResponse> {
  const key = leaderboardKey(date);

  // Try Redis first (fast path)
  try {
    const members = await redis.zrange(key, 0, LIMIT - 1, { withScores: true });

    if (members.length > 0) {
      // Fetch user details
      const userIds = members
        .filter((_, i) => i % 2 === 0)
        .map((m) => m as string);
      const scores = members
        .filter((_, i) => i % 2 === 1)
        .map((m) => Number(m));

      const users = await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, name: true, avatarUrl: true, country: true },
      });

      const userMap = new Map(users.map((u) => [u.id, u]));

      const entries: LeaderboardEntry[] = userIds.map((uid, idx) => {
        const u = userMap.get(uid);
        return {
          rank: idx + 1,
          userId: uid,
          name: u?.name ?? 'Anonymous',
          avatarUrl: u?.avatarUrl ?? null,
          country: u?.country ?? 'BD',
          timeMs: scores[idx],
          hintsUsed: 0, // TODO: store hints in Redis or DB
        };
      });

      return NextResponse.json({ entries, date });
    }
  } catch {
    // Redis unavailable — fall through to DB
  }

  // Fallback: PostgreSQL
  const puzzle = await prisma.puzzle.findUnique({ where: { date } });
  if (!puzzle) {
    return NextResponse.json({ entries: [], date });
  }

  const games = await prisma.game.findMany({
    where: { puzzleId: puzzle.id, solved: true, countsForRanking: true },
    orderBy: { timeMs: 'asc' },
    take: LIMIT,
    include: {
      user: { select: { id: true, name: true, avatarUrl: true, country: true } },
    },
  });

  const entries: LeaderboardEntry[] = games.map((g, i) => ({
    rank: i + 1,
    userId: g.userId,
    name: g.user.name ?? 'Anonymous',
    avatarUrl: g.user.avatarUrl,
    country: g.user.country,
    timeMs: g.timeMs ?? 0,
    hintsUsed: g.hintsUsed,
  }));

  return NextResponse.json({ entries, date });
}

async function getAllTimeLeaderboard(): Promise<NextResponse> {
  // Best personal records across all puzzles
  const best = await prisma.game.groupBy({
    by: ['userId'],
    _min: { timeMs: true },
    where: { solved: true, countsForRanking: true },
    orderBy: { _min: { timeMs: 'asc' } },
    take: LIMIT,
  });

  const userIds = best.map((b) => b.userId);
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, name: true, avatarUrl: true, country: true },
  });
  const userMap = new Map(users.map((u) => [u.id, u]));

  const entries: LeaderboardEntry[] = best.map((b, i) => {
    const u = userMap.get(b.userId);
    return {
      rank: i + 1,
      userId: b.userId,
      name: u?.name ?? 'Anonymous',
      avatarUrl: u?.avatarUrl ?? null,
      country: u?.country ?? 'BD',
      timeMs: b._min.timeMs ?? 0,
      hintsUsed: 0,
    };
  });

  return NextResponse.json({ entries, date: null });
}
