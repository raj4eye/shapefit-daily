/**
 * Backtracking solver for ShapeFit Daily puzzles.
 *
 * Given a grid and a set of seeds, finds ALL valid configurations where:
 *  - Every seed is inside exactly one rectangle.
 *  - Every numbered seed's rectangle has exactly that area.
 *  - Every typed seed's rectangle matches the required shape type.
 *  - The rectangles partition the grid exactly (no gaps, no overlaps).
 *
 * Used by the generator to validate uniqueness (exactly 1 solution must exist).
 */

import type { Seed, PlayerShape, ShapeType } from '@/types/game';

interface SolverGrid {
  rows: number;
  cols: number;
}

/**
 * Get all valid rectangle placements for a seed given the constraints.
 * Returns [top, left, width, height] tuples.
 */
export function candidatesForSeed(
  seed: Seed,
  grid: SolverGrid,
): PlayerShape[] {
  const results: PlayerShape[] = [];
  const { rows, cols } = grid;

  // Try all possible rectangles that contain the seed cell
  for (let top = 0; top <= seed.row; top++) {
    for (let left = 0; left <= seed.col; left++) {
      for (let height = seed.row - top + 1; height <= rows - top; height++) {
        for (let width = seed.col - left + 1; width <= cols - left; width++) {
          // Boundary check
          if (top + height > rows || left + width > cols) continue;

          // Must contain the seed cell
          if (
            seed.row < top || seed.row >= top + height ||
            seed.col < left || seed.col >= left + width
          ) continue;

          const area = width * height;

          // Area constraint (numbered seeds)
          if (seed.area !== null && area !== seed.area) continue;

          // Shape type constraint
          if (!shapeMatches(seed.shapeType, width, height)) continue;

          results.push({ seedId: seed.id, top, left, width, height });
        }
      }
    }
  }

  return results;
}

function shapeMatches(shapeType: ShapeType, width: number, height: number): boolean {
  switch (shapeType) {
    case 'square': return width === height;
    case 'tall':   return height > width;
    case 'wide':   return width > height;
    case 'any':    return true;
  }
}

/**
 * Mark/unmark cells in an occupancy grid.
 * Returns false if placing would overlap an already-occupied cell.
 */
function tryPlace(
  occupied: boolean[][],
  shape: PlayerShape,
  mark: boolean,
): boolean {
  for (let r = shape.top; r < shape.top + shape.height; r++) {
    for (let c = shape.left; c < shape.left + shape.width; c++) {
      if (mark && occupied[r][c]) return false; // overlap
      occupied[r][c] = mark;
    }
  }
  return true;
}

/**
 * Run the solver. Returns all found solutions (up to `limit`).
 * For uniqueness checking, limit = 2 (stop as soon as we find 2).
 */
export function solve(
  seeds: Seed[],
  grid: SolverGrid,
  limit = 2,
): PlayerShape[][] {
  const occupied: boolean[][] = Array.from({ length: grid.rows }, () =>
    new Array(grid.cols).fill(false),
  );

  // Pre-compute candidates for each seed
  const allCandidates: PlayerShape[][] = seeds.map((s) =>
    candidatesForSeed(s, grid),
  );

  const solutions: PlayerShape[][] = [];
  const current: PlayerShape[] = [];

  function backtrack(seedIdx: number) {
    if (solutions.length >= limit) return;

    if (seedIdx === seeds.length) {
      // Check full coverage
      const allCovered = occupied.every((row) => row.every((cell) => cell));
      if (allCovered) {
        solutions.push([...current]);
      }
      return;
    }

    for (const candidate of allCandidates[seedIdx]) {
      if (tryPlace(occupied, candidate, true)) {
        current.push(candidate);
        backtrack(seedIdx + 1);
        current.pop();
        tryPlace(occupied, candidate, false);
        if (solutions.length >= limit) return;
      }
    }
  }

  // Constraint propagation: sort seeds with fewest candidates first
  const sortedIndices = seeds
    .map((_, i) => i)
    .sort((a, b) => allCandidates[a].length - allCandidates[b].length);

  const sortedSeeds = sortedIndices.map((i) => seeds[i]);
  const sortedCandidates = sortedIndices.map((i) => allCandidates[i]);

  function backtrackSorted(seedIdx: number) {
    if (solutions.length >= limit) return;

    if (seedIdx === sortedSeeds.length) {
      const allCovered = occupied.every((row) => row.every((cell) => cell));
      if (allCovered) {
        solutions.push([...current]);
      }
      return;
    }

    for (const candidate of sortedCandidates[seedIdx]) {
      if (tryPlace(occupied, candidate, true)) {
        current.push(candidate);
        backtrackSorted(seedIdx + 1);
        current.pop();
        tryPlace(occupied, candidate, false);
        if (solutions.length >= limit) return;
      }
    }
  }

  backtrackSorted(0);
  return solutions;
}

/**
 * Validate a partial or complete player answer.
 * Returns list of error strings (empty = valid so far).
 */
export function validatePlayerShapes(
  shapes: PlayerShape[],
  seeds: Seed[],
  grid: SolverGrid,
): string[] {
  const errors: string[] = [];
  const occupied: Map<string, string> = new Map(); // "r,c" -> seedId

  for (const shape of shapes) {
    const seed = seeds.find((s) => s.id === shape.seedId);
    if (!seed) {
      errors.push(`Unknown seed: ${shape.seedId}`);
      continue;
    }

    // Boundary
    if (shape.top < 0 || shape.left < 0 ||
        shape.top + shape.height > grid.rows ||
        shape.left + shape.width > grid.cols) {
      errors.push(`Shape for ${seed.id} is out of bounds`);
      continue;
    }

    // Seed inside shape
    if (
      seed.row < shape.top || seed.row >= shape.top + shape.height ||
      seed.col < shape.left || seed.col >= shape.left + shape.width
    ) {
      errors.push(`Seed ${seed.id} is not inside its own shape`);
    }

    // Area constraint
    const area = shape.width * shape.height;
    if (seed.area !== null && area !== seed.area) {
      errors.push(`Shape for ${seed.id} has area ${area}, expected ${seed.area}`);
    }

    // Shape type constraint
    if (!shapeMatches(seed.shapeType, shape.width, shape.height)) {
      errors.push(`Shape for ${seed.id} has wrong shape type`);
    }

    // Overlap check
    for (let r = shape.top; r < shape.top + shape.height; r++) {
      for (let c = shape.left; c < shape.left + shape.width; c++) {
        const key = `${r},${c}`;
        if (occupied.has(key)) {
          errors.push(`Overlap between ${shape.seedId} and ${occupied.get(key)} at [${r},${c}]`);
        } else {
          occupied.set(key, shape.seedId);
        }
      }
    }
  }

  return errors;
}

/**
 * Check if a complete placement covers every cell exactly once.
 */
export function isComplete(
  shapes: PlayerShape[],
  seeds: Seed[],
  grid: SolverGrid,
): boolean {
  if (shapes.length !== seeds.length) return false;
  const errors = validatePlayerShapes(shapes, seeds, grid);
  if (errors.length > 0) return false;

  // All cells covered
  const totalCells = grid.rows * grid.cols;
  const coveredCells = shapes.reduce((sum, s) => sum + s.width * s.height, 0);
  return coveredCells === totalCells;
}
