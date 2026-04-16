/**
 * GET /api/puzzle/[date]
 * Returns the public puzzle data for a given date (no solution).
 * Used for puzzle previews on home page.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import type { Puzzle } from '@/types/game';

export async function GET(
  _req: NextRequest,
  { params }: { params: { date: string } },
) {
  const { date } = params;

  // Validate date format
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: 'Invalid date format' }, { status: 400 });
  }

  const puzzle = await prisma.puzzle.findUnique({ where: { date } });

  if (!puzzle) {
    return NextResponse.json({ error: 'No puzzle for this date' }, { status: 404 });
  }

  const publicPuzzle: Puzzle = {
    id: puzzle.id,
    date: puzzle.date,
    rows: puzzle.rows,
    cols: puzzle.cols,
    seeds: JSON.parse(puzzle.seedsJson),
    difficulty: puzzle.difficulty as Puzzle['difficulty'],
  };

  return NextResponse.json({ puzzle: publicPuzzle });
}
