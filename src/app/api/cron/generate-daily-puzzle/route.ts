/**
 * GET|POST /api/cron/generate-daily-puzzle
 *
 * Generates the puzzle for tomorrow (or a specified date).
 * Called by Vercel Cron at 23:00 UTC (= 05:00 Dhaka = shortly before midnight reset).
 *
 * Cron schedule in vercel.json:
 * { "path": "/api/cron/generate-daily-puzzle", "schedule": "0 23 * * *" }
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { buildPuzzle } from '@/lib/game/generator';
import { format, toZonedTime } from 'date-fns-tz';
import { addDays } from 'date-fns';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/options';
import type { Difficulty } from '@/types/game';
import { randomUUID } from 'crypto';

const CRON_SECRET = process.env.CRON_SECRET;

export async function GET(req: NextRequest) {
  return generateHandler(req, {});
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  return generateHandler(req, body);
}

async function generateHandler(
  req: NextRequest,
  body: { date?: string; difficulty?: Difficulty; adminOverride?: boolean },
) {
  // Auth: allow Vercel cron (secret header) or admin override
  const cronHeader = req.headers.get('authorization');
  const isVercelCron = CRON_SECRET && cronHeader === `Bearer ${CRON_SECRET}`;

  if (!isVercelCron && !body.adminOverride) {
    const session = await getServerSession(authOptions);
    const userId = (session?.user as { id?: string })?.id;

    if (userId) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { isAdmin: true },
      });
      if (!user?.isAdmin) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    } else {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  // Date: tomorrow Dhaka by default (cron runs before midnight)
  const now = toZonedTime(new Date(), 'Asia/Dhaka');
  const targetDate = body.date ?? format(addDays(now, 1), 'yyyy-MM-dd', { timeZone: 'Asia/Dhaka' });
  const difficulty: Difficulty = body.difficulty ?? 'medium';

  // Check if puzzle already exists for this date
  const existing = await prisma.puzzle.findUnique({ where: { date: targetDate } });
  if (existing && !body.adminOverride) {
    return NextResponse.json({ ok: true, puzzleId: existing.id, message: 'Already exists' });
  }

  // Generate puzzle
  const puzzleId = randomUUID();
  const puzzle = buildPuzzle(difficulty, targetDate, puzzleId);

  if (existing && body.adminOverride) {
    // Overwrite
    await prisma.puzzle.update({
      where: { id: existing.id },
      data: {
        rows: puzzle.rows,
        cols: puzzle.cols,
        difficulty,
        seedsJson: JSON.stringify(puzzle.seeds),
        solutionJson: JSON.stringify(puzzle.solution),
      },
    });
    return NextResponse.json({ ok: true, puzzleId: existing.id });
  }

  await prisma.puzzle.create({
    data: {
      id: puzzleId,
      date: targetDate,
      rows: puzzle.rows,
      cols: puzzle.cols,
      difficulty,
      seedsJson: JSON.stringify(puzzle.seeds),
      solutionJson: JSON.stringify(puzzle.solution),
    },
  });

  return NextResponse.json({ ok: true, puzzleId });
}
