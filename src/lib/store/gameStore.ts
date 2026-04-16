/**
 * Zustand store for ShapeFit Daily game state.
 * Handles: puzzle loading, shape placement/removal, timer, undo, hints, win detection.
 */

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import type {
  GameState,
  Puzzle,
  PlayerShape,
  Seed,
} from '@/types/game';
import { validatePlayerShapes, isComplete } from '@/lib/game/solver';
import { candidatesForSeed } from '@/lib/game/solver';

// ─────────────────────────────────────────────────────────────────────────────
// Actions
// ─────────────────────────────────────────────────────────────────────────────

interface GameActions {
  // Lifecycle
  loadPuzzle: (puzzle: Puzzle, gameId: string) => void;
  startTimer: () => void;
  tick: (nowMs: number) => void;
  resetGame: () => void;

  // Shape placement
  activateSeed: (seedId: string) => void;
  deactivateSeed: () => void;
  commitShape: (shape: PlayerShape) => void;
  removeShape: (seedId: string) => void;
  undo: () => void;

  // Hint
  requestHint: (solution: PlayerShape[]) => void;
  clearHint: () => void;

  // Validation
  validate: () => void;
}

const initialState: GameState = {
  puzzle: null,
  shapes: [],
  draft: null,
  activeSeedId: null,
  undoStack: [],
  status: 'idle',
  startedAt: null,
  elapsedMs: 0,
  hintsUsed: 0,
  hintSeedId: null,
  validationErrors: [],
  gameId: null,
};

export const useGameStore = create<GameState & GameActions>()(
  immer((set, get) => ({
    ...initialState,

    // ── Lifecycle ────────────────────────────────────────────────────────────

    loadPuzzle(puzzle, gameId) {
      set((s) => {
        Object.assign(s, initialState);
        s.puzzle = puzzle;
        s.gameId = gameId;
        s.status = 'idle';
      });
    },

    startTimer() {
      set((s) => {
        if (s.startedAt === null) {
          s.startedAt = Date.now();
          s.status = 'playing';
        }
      });
    },

    tick(nowMs) {
      set((s) => {
        if (s.startedAt !== null && s.status === 'playing') {
          s.elapsedMs = nowMs - s.startedAt;
        }
      });
    },

    resetGame() {
      set((s) => {
        Object.assign(s, initialState);
      });
    },

    // ── Shape placement ──────────────────────────────────────────────────────

    activateSeed(seedId) {
      set((s) => {
        // If clicking the already-active seed, deactivate
        if (s.activeSeedId === seedId) {
          s.activeSeedId = null;
          return;
        }
        // Remove existing shape for this seed (re-editing)
        const existingIdx = s.shapes.findIndex((sh) => sh.seedId === seedId);
        if (existingIdx !== -1) {
          s.undoStack.push([...s.shapes]);
          s.shapes.splice(existingIdx, 1);
        }
        s.activeSeedId = seedId;
        s.draft = null;
      });
    },

    deactivateSeed() {
      set((s) => {
        s.activeSeedId = null;
        s.draft = null;
      });
    },

    commitShape(shape) {
      const state = get();
      if (!state.puzzle) return;

      // Push to undo stack before committing
      set((s) => {
        s.undoStack.push([...s.shapes]);
        // Remove existing shape for this seed if present
        s.shapes = s.shapes.filter((sh) => sh.seedId !== shape.seedId);
        s.shapes.push(shape);
        s.activeSeedId = null;
        s.draft = null;
        // Limit undo stack to 50 states
        if (s.undoStack.length > 50) s.undoStack.shift();
      });

      // Check win condition
      const newState = get();
      if (!newState.puzzle) return;

      const { puzzle, shapes } = newState;
      if (
        shapes.length === puzzle.seeds.length &&
        isComplete(shapes, puzzle.seeds, { rows: puzzle.rows, cols: puzzle.cols })
      ) {
        set((s) => {
          s.status = 'won';
        });
      }
    },

    removeShape(seedId) {
      set((s) => {
        s.undoStack.push([...s.shapes]);
        s.shapes = s.shapes.filter((sh) => sh.seedId !== seedId);
        if (s.undoStack.length > 50) s.undoStack.shift();
      });
    },

    undo() {
      set((s) => {
        const prev = s.undoStack.pop();
        if (prev !== undefined) {
          s.shapes = prev;
          s.activeSeedId = null;
          s.draft = null;
          s.status = 'playing';
        }
      });
    },

    // ── Hint ─────────────────────────────────────────────────────────────────

    requestHint(solution) {
      const state = get();
      if (!state.puzzle) return;

      // Find a seed that is not yet correctly placed
      const solvedSeedIds = new Set(state.shapes.map((s) => s.seedId));
      const unsolvedSeeds = state.puzzle.seeds.filter((s) => !solvedSeedIds.has(s.id));

      if (unsolvedSeeds.length === 0) return;

      // Pick a random unsolved seed
      const targetSeed = unsolvedSeeds[Math.floor(Math.random() * unsolvedSeeds.length)];
      const hintShape = solution.find((sh) => sh.seedId === targetSeed.id);
      if (!hintShape) return;

      set((s) => {
        s.undoStack.push([...s.shapes]);
        s.shapes = s.shapes.filter((sh) => sh.seedId !== hintShape.seedId);
        s.shapes.push(hintShape);
        s.hintsUsed += 1;
        s.hintSeedId = hintShape.seedId;
        s.activeSeedId = null;
        s.draft = null;
      });

      // Auto-clear hint highlight after 2 seconds
      setTimeout(() => get().clearHint(), 2000);

      // Check win after hint
      const newState = get();
      if (!newState.puzzle) return;
      if (
        newState.shapes.length === newState.puzzle.seeds.length &&
        isComplete(newState.shapes, newState.puzzle.seeds, {
          rows: newState.puzzle.rows,
          cols: newState.puzzle.cols,
        })
      ) {
        set((s) => { s.status = 'won'; });
      }
    },

    clearHint() {
      set((s) => { s.hintSeedId = null; });
    },

    // ── Validation ───────────────────────────────────────────────────────────

    validate() {
      const state = get();
      if (!state.puzzle) return;
      const errors = validatePlayerShapes(
        state.shapes,
        state.puzzle.seeds,
        { rows: state.puzzle.rows, cols: state.puzzle.cols },
      );
      set((s) => { s.validationErrors = errors; });
    },
  })),
);

// ─────────────────────────────────────────────────────────────────────────────
// Selector helpers
// ─────────────────────────────────────────────────────────────────────────────

export const selectShapeForSeed = (seedId: string) => (s: GameState) =>
  s.shapes.find((sh) => sh.seedId === seedId) ?? null;

export const selectSeedById = (seedId: string) => (s: GameState) =>
  s.puzzle?.seeds.find((seed) => seed.id === seedId) ?? null;

export const selectIsActive = (seedId: string) => (s: GameState) =>
  s.activeSeedId === seedId;

export const selectCoveredCells = (s: GameState): Set<string> => {
  const cells = new Set<string>();
  for (const sh of s.shapes) {
    for (let r = sh.top; r < sh.top + sh.height; r++) {
      for (let c = sh.left; c < sh.left + sh.width; c++) {
        cells.add(`${r},${c}`);
      }
    }
  }
  return cells;
};
