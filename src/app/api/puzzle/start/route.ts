/**
 * POST /api/puzzle/start
 *
 * Starts a new game session for the authenticated user.
 * Checks play credits, deducts one, returns the puzzle (without solution).
 *
 * Response 200: { puzzle, gameId, solution (if admin), hintsLeft }
 * Response 402: { error: 'no_plays' } → show paywall
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, ensureDailyReset } from '@/lib/auth/options';
import { prisma } from '@/lib/db/prisma';
import { format, toZonedTime } from 'date-fns-tz';
import { generatePuzzle } from '@/lib/game/generator';
import type { Puzzle } from '@/types/game';

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);

  // Guest play using fingerprint header
  const fingerprint = req.headers.get('x-fingerprint');

  let userId: string | null = null;

  if (session?.user) {
    userId = (session.user as { id?: string }).id ?? null;
  } else if (fingerprint) {
    // Upsert guest user
    const guest = await prisma.user.upsert({
      where: { fingerprint },
      create: { fingerprint, isGuest: true, playsRemaining: 1, hintsRemaining: 1 },
      update: {},
    });
    userId = guest.id;
  }

  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Reset daily plays if new day
  await ensureDailyReset(userId);

  // Fetch user
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { playsRemaining: true, hintsRemaining: true, isGuest: true },
  });

  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  if (user.playsRemaining <= 0) {
    return NextResponse.json({ error: 'no_plays' }, { status: 402 });
  }

  // Get today's puzzle
  const now = toZonedTime(new Date(), 'Asia/Dhaka');
  const todayStr = format(now, 'yyyy-MM-dd', { timeZone: 'Asia/Dhaka' });

  let puzzle = await prisma.puzzle.findUnique({ where: { date: todayStr } });

  // Auto-generate if missing (shouldn't happen in prod — cron handles it)
  if (!puzzle) {
    const gen = generatePuzzle('medium');
    puzzle = await prisma.puzzle.create({
      data: {
        date: todayStr,
        rows: gen.rows,
        cols: gen.cols,
        difficulty: 'medium',
        seedsJson: JSON.stringify(gen.seeds),
        solutionJson: JSON.stringify(gen.solution),
      },
    });
  }

  // Check if user already has an existing game for today (only first counts for ranking)
  const existingGame = await prisma.game.findFirst({
    where: { userId, puzzleId: puzzle.id },
    orderBy: { startedAt: 'desc' },
  });

  const countsForRanking = !existingGame; // First game = counts

  // Deduct 1 play credit
  await prisma.user.update({
    where: { id: userId },
    data: { playsRemaining: { decrement: 1 } },
  });

  // Create game session
  const game = await prisma.game.create({
    data: {
      userId,
      puzzleId: puzzle.id,
      countsForRanking,
    },
  });

  // Build public puzzle object (strip solution)
  const publicPuzzle: Puzzle = {
    id: puzzle.id,
    date: puzzle.date,
    rows: puzzle.rows,
    cols: puzzle.cols,
    seeds: JSON.parse(puzzle.seedsJson),
    difficulty: puzzle.difficulty as Puzzle['difficulty'],
  };

  // Send solution to client for hint system (validated server-side on complete)
  const solution = JSON.parse(puzzle.solutionJson);

  return NextResponse.json({
    puzzle: publicPuzzle,
    gameId: game.id,
    solution,
    hintsLeft: user.hintsRemaining,
    countsForRanking,
  });
}
