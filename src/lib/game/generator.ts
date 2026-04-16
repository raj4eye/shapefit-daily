/**
 * Puzzle generator for ShapeFit Daily.
 *
 * Algorithm:
 *  1. Start with empty R×C grid.
 *  2. Recursively split grid into non-overlapping rectangles (partition).
 *  3. For each rectangle choose a random seed cell.
 *  4. Assign area constraint (70% numbered, 30% unnumbered).
 *  5. Assign shape-type lock (60% solid/locked, 40% dashed/any).
 *  6. Run solver — if not exactly 1 solution, retry (max 50 attempts).
 */

import { solve } from './solver';
import { SHAPE_COLORS, DIFFICULTY_CONFIG } from './constants';
import type { Seed, PlayerShape, Puzzle, Difficulty, ShapeType } from '@/types/game';

// Seeded-ish RNG for reproducibility within a generation attempt
function rand(max: number): number {
  return Math.floor(Math.random() * max);
}

function pick<T>(arr: T[]): T {
  return arr[rand(arr.length)];
}

// ─────────────────────────────────────────────────────────────────────────────
// Grid partitioning
// ─────────────────────────────────────────────────────────────────────────────

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

/**
 * Recursively split a rectangle into smaller rectangles.
 * Stops when min area is reached or randomly.
 */
function splitRect(rect: Rect, minArea: number, maxArea: number, depth = 0): Rect[] {
  const area = rect.width * rect.height;

  // Stop splitting if small enough or random stop
  if (area <= minArea) return [rect];
  if (area <= maxArea && (depth > 1 || Math.random() < 0.35)) return [rect];

  // Try to split horizontally or vertically
  const canSplitH = rect.height >= 2;
  const canSplitV = rect.width >= 2;

  if (!canSplitH && !canSplitV) return [rect];

  const preferH = canSplitH && (!canSplitV || Math.random() < 0.5);

  if (preferH) {
    // Split horizontally at a random row within [1, height-1]
    const splitAt = 1 + rand(rect.height - 1);
    const top: Rect = { top: rect.top, left: rect.left, width: rect.width, height: splitAt };
    const bottom: Rect = { top: rect.top + splitAt, left: rect.left, width: rect.width, height: rect.height - splitAt };
    return [
      ...splitRect(top, minArea, maxArea, depth + 1),
      ...splitRect(bottom, minArea, maxArea, depth + 1),
    ];
  } else {
    const splitAt = 1 + rand(rect.width - 1);
    const left: Rect = { top: rect.top, left: rect.left, width: splitAt, height: rect.height };
    const right: Rect = { top: rect.top, left: rect.left + splitAt, width: rect.width - splitAt, height: rect.height };
    return [
      ...splitRect(left, minArea, maxArea, depth + 1),
      ...splitRect(right, minArea, maxArea, depth + 1),
    ];
  }
}

/**
 * Validate that a set of rectangles is a perfect partition of the grid.
 */
function validatePartition(rects: Rect[], rows: number, cols: number): boolean {
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(0));
  for (const r of rects) {
    for (let y = r.top; y < r.top + r.height; y++) {
      for (let x = r.left; x < r.left + r.width; x++) {
        if (y >= rows || x >= cols) return false;
        if (grid[y][x] !== 0) return false;
        grid[y][x] = 1;
      }
    }
  }
  return grid.every((row) => row.every((c) => c === 1));
}

// ─────────────────────────────────────────────────────────────────────────────
// Seed generation from rectangles
// ─────────────────────────────────────────────────────────────────────────────

function rectShapeType(r: Rect): 'square' | 'tall' | 'wide' {
  if (r.width === r.height) return 'square';
  if (r.height > r.width) return 'tall';
  return 'wide';
}

function buildSeedsFromPartition(rects: Rect[], colorStart: number): Seed[] {
  return rects.map((rect, i) => {
    const area = rect.width * rect.height;
    const isNumbered = Math.random() < 0.70;
    const shapeType = rectShapeType(rect);
    const isLocked = Math.random() < 0.60;

    // Pick a random cell inside the rect for the seed
    const seedRow = rect.top + rand(rect.height);
    const seedCol = rect.left + rand(rect.width);

    return {
      id: `seed_${i}`,
      row: seedRow,
      col: seedCol,
      color: SHAPE_COLORS[(colorStart + i) % SHAPE_COLORS.length],
      area: isNumbered ? area : null,
      shapeType: isLocked ? shapeType : 'any' as ShapeType,
    };
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Main generator
// ─────────────────────────────────────────────────────────────────────────────

const MAX_ATTEMPTS = 50;

export interface GeneratedPuzzle {
  seeds: Seed[];
  solution: PlayerShape[];
  rows: number;
  cols: number;
}

export function generatePuzzle(difficulty: Difficulty): GeneratedPuzzle {
  const cfg = DIFFICULTY_CONFIG[difficulty];
  const { rows, cols } = cfg;
  const colorStart = rand(SHAPE_COLORS.length);

  // min/max area per piece
  const totalArea = rows * cols;
  const minArea = Math.max(2, Math.floor(totalArea / (cfg.maxSeeds + 2)));
  const maxArea = Math.ceil(totalArea / (cfg.minSeeds - 1));

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    // Step 1: partition the grid
    const rootRect: Rect = { top: 0, left: 0, width: cols, height: rows };
    const rects = splitRect(rootRect, minArea, maxArea);

    // Reject if outside seed count range
    if (rects.length < cfg.minSeeds || rects.length > cfg.maxSeeds) continue;

    // Step 2: validate partition
    if (!validatePartition(rects, rows, cols)) continue;

    // Step 3: build seeds
    const seeds = buildSeedsFromPartition(rects, colorStart);

    // Step 4: solve — must have exactly 1 solution
    const solutions = solve(seeds, { rows, cols }, 2);
    if (solutions.length !== 1) continue;

    return {
      seeds,
      solution: solutions[0],
      rows,
      cols,
    };
  }

  // Fallback: generate a trivially simple puzzle (shouldn't happen in practice)
  return generateFallback(rows, cols);
}

/** Last-resort fallback: 2 rectangles side-by-side */
function generateFallback(rows: number, cols: number): GeneratedPuzzle {
  const halfCol = Math.floor(cols / 2);
  const seeds: Seed[] = [
    {
      id: 'seed_0',
      row: Math.floor(rows / 2),
      col: Math.floor(halfCol / 2),
      color: SHAPE_COLORS[0],
      area: rows * halfCol,
      shapeType: 'any',
    },
    {
      id: 'seed_1',
      row: Math.floor(rows / 2),
      col: halfCol + Math.floor((cols - halfCol) / 2),
      color: SHAPE_COLORS[1],
      area: rows * (cols - halfCol),
      shapeType: 'any',
    },
  ];
  const solution: PlayerShape[] = [
    { seedId: 'seed_0', top: 0, left: 0, width: halfCol, height: rows },
    { seedId: 'seed_1', top: 0, left: halfCol, width: cols - halfCol, height: rows },
  ];
  return { seeds, solution, rows, cols };
}

// ─────────────────────────────────────────────────────────────────────────────
// Full puzzle object builder (for cron/API use)
// ─────────────────────────────────────────────────────────────────────────────

export function buildPuzzle(
  difficulty: Difficulty,
  date: string,
  id: string,
): Puzzle & { solution: PlayerShape[] } {
  const { seeds, solution, rows, cols } = generatePuzzle(difficulty);
  return {
    id,
    date,
    rows,
    cols,
    seeds,
    difficulty,
    solution,
  };
}
