'use client';

/**
 * GameBoard — the interactive grid where the player places shapes.
 *
 * Interaction model:
 *  1. Tap a seed → it becomes "active" (activeSeedId is set).
 *  2. While active, drag from seed outward to form a rectangle (draft shape).
 *  3. On pointer-up the shape is committed.
 *  4. Tapping an already-placed seed lets the user re-edit it.
 */

import React, { useRef, useCallback, useEffect, useState } from 'react';
import { useGameStore } from '@/lib/store/gameStore';
import type { PlayerShape, Seed } from '@/types/game';
import { hexToRgba } from '@/lib/game/constants';
import SeedTile from './SeedTile';

interface GameBoardProps {
  cellSize?: number; // px per cell, default auto
}

export default function GameBoard({ cellSize: propCellSize }: GameBoardProps) {
  const {
    puzzle,
    shapes,
    draft,
    activeSeedId,
    hintSeedId,
    status,
    startTimer,
    activateSeed,
    deactivateSeed,
    commitShape,
  } = useGameStore();

  const boardRef = useRef<HTMLDivElement>(null);
  const [cellSize, setCellSize] = useState(propCellSize ?? 44);
  const dragging = useRef(false);
  const dragSeedId = useRef<string | null>(null);
  const [draftShape, setDraftShape] = useState<PlayerShape | null>(null);

  // Responsive cell size
  useEffect(() => {
    if (propCellSize) return;
    function resize() {
      const container = boardRef.current?.parentElement;
      if (!container || !puzzle) return;
      const maxW = container.clientWidth - 16;
      const maxH = window.innerHeight * 0.60;
      const byWidth = Math.floor(maxW / puzzle.cols);
      const byHeight = Math.floor(maxH / puzzle.rows);
      setCellSize(Math.max(32, Math.min(byWidth, byHeight, 56)));
    }
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [puzzle, propCellSize]);

  const gridToCell = useCallback(
    (clientX: number, clientY: number): { row: number; col: number } | null => {
      const board = boardRef.current;
      if (!board || !puzzle) return null;
      const rect = board.getBoundingClientRect();
      const relX = clientX - rect.left;
      const relY = clientY - rect.top;
      const col = Math.floor(relX / cellSize);
      const row = Math.floor(relY / cellSize);
      if (row < 0 || row >= puzzle.rows || col < 0 || col >= puzzle.cols) return null;
      return { row, col };
    },
    [cellSize, puzzle],
  );

  /** Compute the draft rectangle from seed to current pointer position */
  const computeDraft = useCallback(
    (seed: Seed, toRow: number, toCol: number): PlayerShape => {
      const top = Math.min(seed.row, toRow);
      const left = Math.min(seed.col, toCol);
      const height = Math.abs(toRow - seed.row) + 1;
      const width = Math.abs(toCol - seed.col) + 1;
      return { seedId: seed.id, top, left, width, height };
    },
    [],
  );

  // ── Pointer events ─────────────────────────────────────────────────────────

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);

      // Ensure timer is running
      startTimer();

      const cell = gridToCell(e.clientX, e.clientY);
      if (!cell || !puzzle) return;

      // Check if pointer is on a seed
      const seed = puzzle.seeds.find(
        (s) => s.row === cell.row && s.col === cell.col,
      );

      if (seed) {
        activateSeed(seed.id);
        dragging.current = true;
        dragSeedId.current = seed.id;
        setDraftShape(computeDraft(seed, cell.row, cell.col));
      } else if (activeSeedId) {
        // Clicked somewhere else while a seed is active → deactivate
        deactivateSeed();
        dragging.current = false;
        dragSeedId.current = null;
        setDraftShape(null);
      }
    },
    [puzzle, activeSeedId, startTimer, gridToCell, activateSeed, deactivateSeed, computeDraft],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragging.current || !dragSeedId.current || !puzzle) return;
      const cell = gridToCell(e.clientX, e.clientY);
      if (!cell) return;
      const seed = puzzle.seeds.find((s) => s.id === dragSeedId.current);
      if (!seed) return;
      setDraftShape(computeDraft(seed, cell.row, cell.col));
    },
    [puzzle, gridToCell, computeDraft],
  );

  const onPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragging.current || !dragSeedId.current || !draftShape || !puzzle) {
        dragging.current = false;
        dragSeedId.current = null;
        return;
      }

      // Validate that the draft contains the seed
      const seed = puzzle.seeds.find((s) => s.id === dragSeedId.current);
      if (seed) {
        const { top, left, width, height } = draftShape;
        const seedInside =
          seed.row >= top && seed.row < top + height &&
          seed.col >= left && seed.col < left + width;
        if (seedInside) {
          commitShape(draftShape);
        }
      }

      dragging.current = false;
      dragSeedId.current = null;
      setDraftShape(null);
    },
    [draftShape, puzzle, commitShape],
  );

  if (!puzzle) return null;

  const boardWidth = puzzle.cols * cellSize;
  const boardHeight = puzzle.rows * cellSize;

  // Build a lookup of committed shapes
  const shapeMap = new Map<string, PlayerShape>(shapes.map((sh) => [sh.seedId, sh]));

  return (
    <div className="flex justify-center items-center w-full">
      <div
        style={{
          position: 'relative',
          width: boardWidth,
          height: boardHeight,
          border: '2px solid #E2E8F0',
          borderRadius: 12,
          background: '#F8FAFC',
          touchAction: 'none',
          userSelect: 'none',
          WebkitUserSelect: 'none',
        }}
        ref={boardRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        role="grid"
        aria-label="ShapeFit puzzle board"
      >
        {/* Grid lines */}
        <GridLines rows={puzzle.rows} cols={puzzle.cols} cellSize={cellSize} />

        {/* Committed shapes */}
        {shapes.map((sh) => {
          const seed = puzzle.seeds.find((s) => s.id === sh.seedId);
          if (!seed) return null;
          return (
            <ShapeOverlay
              key={sh.seedId}
              shape={sh}
              color={seed.color}
              cellSize={cellSize}
              isHint={sh.seedId === hintSeedId}
            />
          );
        })}

        {/* Draft shape (while dragging) */}
        {draftShape && (() => {
          const seed = puzzle.seeds.find((s) => s.id === draftShape.seedId);
          if (!seed) return null;
          const isValid = isDraftValid(draftShape, seed, puzzle.seeds, shapes, puzzle.rows, puzzle.cols);
          return (
            <ShapeOverlay
              shape={draftShape}
              color={isValid ? seed.color : '#EF4444'}
              cellSize={cellSize}
              isDraft
              isValid={isValid}
            />
          );
        })()}

        {/* Seed tiles */}
        {puzzle.seeds.map((seed) => (
          <SeedTile
            key={seed.id}
            seed={seed}
            cellSize={cellSize}
            isActive={activeSeedId === seed.id}
            isPlaced={shapeMap.has(seed.id)}
            isHint={seed.id === hintSeedId}
          />
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────────

function GridLines({
  rows,
  cols,
  cellSize,
}: {
  rows: number;
  cols: number;
  cellSize: number;
}) {
  return (
    <svg
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      width={cols * cellSize}
      height={rows * cellSize}
    >
      {/* Vertical lines */}
      {Array.from({ length: cols - 1 }, (_, i) => (
        <line
          key={`v${i}`}
          x1={(i + 1) * cellSize}
          y1={0}
          x2={(i + 1) * cellSize}
          y2={rows * cellSize}
          stroke="#CBD5E1"
          strokeWidth={1}
          strokeDasharray="4 2"
        />
      ))}
      {/* Horizontal lines */}
      {Array.from({ length: rows - 1 }, (_, i) => (
        <line
          key={`h${i}`}
          x1={0}
          y1={(i + 1) * cellSize}
          x2={cols * cellSize}
          y2={(i + 1) * cellSize}
          stroke="#CBD5E1"
          strokeWidth={1}
          strokeDasharray="4 2"
        />
      ))}
    </svg>
  );
}

function ShapeOverlay({
  shape,
  color,
  cellSize,
  isDraft = false,
  isValid = true,
  isHint = false,
}: {
  shape: PlayerShape;
  color: string;
  cellSize: number;
  isDraft?: boolean;
  isValid?: boolean;
  isHint?: boolean;
}) {
  const x = shape.left * cellSize + 1;
  const y = shape.top * cellSize + 1;
  const w = shape.width * cellSize - 2;
  const h = shape.height * cellSize - 2;

  const fillColor = hexToRgba(color, isDraft ? 0.15 : 0.20);
  const borderColor = isValid ? color : '#EF4444';
  const borderWidth = isHint ? 3 : 2;

  return (
    <div
      style={{
        position: 'absolute',
        top: y,
        left: x,
        width: w,
        height: h,
        backgroundColor: fillColor,
        border: `${borderWidth}px solid ${borderColor}`,
        borderRadius: 4,
        pointerEvents: 'none',
        transition: isDraft ? 'none' : 'all 0.1s ease',
        boxShadow: isHint ? `0 0 0 2px ${color}40` : undefined,
      }}
      aria-hidden="true"
    />
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Validation helper for draft shapes
// ─────────────────────────────────────────────────────────────────────────────

function isDraftValid(
  draft: PlayerShape,
  seed: Seed,
  allSeeds: Seed[],
  committed: PlayerShape[],
  rows: number,
  cols: number,
): boolean {
  // Out of bounds
  if (draft.top < 0 || draft.left < 0) return false;
  if (draft.top + draft.height > rows) return false;
  if (draft.left + draft.width > cols) return false;

  // Area constraint
  if (seed.area !== null && draft.width * draft.height !== seed.area) return false;

  // Shape type constraint
  const { width: w, height: h } = draft;
  if (seed.shapeType === 'square' && w !== h) return false;
  if (seed.shapeType === 'tall' && h <= w) return false;
  if (seed.shapeType === 'wide' && w <= h) return false;

  // No overlap with committed shapes (excluding the seed being edited)
  for (const sh of committed) {
    if (sh.seedId === draft.seedId) continue;
    // AABB overlap check
    if (
      draft.left < sh.left + sh.width &&
      draft.left + draft.width > sh.left &&
      draft.top < sh.top + sh.height &&
      draft.top + draft.height > sh.top
    ) {
      return false;
    }
  }

  return true;
}
