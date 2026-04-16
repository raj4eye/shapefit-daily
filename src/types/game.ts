// ─────────────────────────────────────────────────────────────────────────────
// Core Game Types — ShapeFit Daily
// ─────────────────────────────────────────────────────────────────────────────

export type ShapeType = 'square' | 'tall' | 'wide' | 'any';
export type Difficulty = 'easy' | 'medium' | 'hard';

export interface Seed {
  id: string;
  row: number;          // 0-indexed
  col: number;          // 0-indexed
  color: string;        // hex color
  area: number | null;  // null = unnumbered (free size)
  shapeType: ShapeType; // 'any' = dashed border
}

/**
 * A rectangle placed by the player (or the solution) to cover a seed.
 * Coordinates are 0-indexed, dimensions are in cells.
 */
export interface PlayerShape {
  seedId: string;
  top: number;          // row of top-left corner
  left: number;         // col of top-left corner
  width: number;        // number of columns
  height: number;       // number of rows
}

export interface Puzzle {
  id: string;
  date: string;         // YYYY-MM-DD (Asia/Dhaka)
  rows: number;
  cols: number;
  seeds: Seed[];
  difficulty: Difficulty;
  // solution is server-only, never sent to client
}

// ─────────────────────────────────────────────────────────────────────────────
// Client-side game state
// ─────────────────────────────────────────────────────────────────────────────

export type GameStatus = 'idle' | 'playing' | 'won' | 'error';

export interface DragState {
  seedId: string;
  anchorRow: number;    // seed's row (anchor point for expansion)
  anchorCol: number;    // seed's col
  currentRow: number;
  currentCol: number;
}

export interface GameState {
  puzzle: Puzzle | null;
  shapes: PlayerShape[];          // committed placements
  draft: PlayerShape | null;      // shape being dragged right now
  activeSeedId: string | null;    // currently selected seed
  undoStack: PlayerShape[][];     // stack of previous shape arrays
  status: GameStatus;
  startedAt: number | null;       // Date.now() when timer started
  elapsedMs: number;              // current elapsed time in ms
  hintsUsed: number;
  hintSeedId: string | null;      // seed whose placement was revealed
  validationErrors: string[];     // list of error messages
  gameId: string | null;          // server-issued game session id
}

// ─────────────────────────────────────────────────────────────────────────────
// Validation helpers
// ─────────────────────────────────────────────────────────────────────────────

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Leaderboard
// ─────────────────────────────────────────────────────────────────────────────

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  avatarUrl: string | null;
  country: string;
  timeMs: number;
  hintsUsed: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Payment
// ─────────────────────────────────────────────────────────────────────────────

export type PackType = 'single' | 'bundle5' | 'bundle15' | 'unlimited_day';
export type PaymentMethod = 'sslcommerz' | 'stripe' | 'bkash' | 'nagad' | 'rocket';

export interface Pack {
  id: PackType;
  label: string;
  plays: number | 'unlimited';
  priceBdt: number;
  priceUsd: number; // in dollars
  popular?: boolean;
}

export const PACKS: Pack[] = [
  { id: 'single',        label: 'Single Play',    plays: 1,           priceBdt: 20,  priceUsd: 0.18 },
  { id: 'bundle5',       label: '5 Plays',         plays: 5,           priceBdt: 80,  priceUsd: 0.72 },
  { id: 'bundle15',      label: '15 Plays',        plays: 15,          priceBdt: 200, priceUsd: 1.80, popular: true },
  { id: 'unlimited_day', label: 'Unlimited Today', plays: 'unlimited', priceBdt: 100, priceUsd: 0.90 },
];

export const PLAYS_BY_PACK: Record<PackType, number> = {
  single:        1,
  bundle5:       5,
  bundle15:      15,
  unlimited_day: 999, // treated as "unlimited" for the day
};
