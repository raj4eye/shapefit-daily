'use client';

/**
 * SeedTile — the colored tile that sits at a seed cell on the grid.
 * Shows the area number (if numbered) and border style (solid = locked, dashed = any).
 */

import React from 'react';
import type { Seed } from '@/types/game';

interface SeedTileProps {
  seed: Seed;
  cellSize: number;
  isActive: boolean;
  isPlaced: boolean;
  isHint: boolean;
}

export default function SeedTile({
  seed,
  cellSize,
  isActive,
  isPlaced,
  isHint,
}: SeedTileProps) {
  const padding = Math.max(2, Math.floor(cellSize * 0.1));
  const tileSize = cellSize - padding * 2;

  const borderStyle = seed.shapeType === 'any' ? 'dashed' : 'solid';
  const borderWidth = isActive ? 3 : 2;
  const borderColor = isActive ? '#FFFFFF' : seed.color;

  const fontSize = tileSize > 30 ? 16 : tileSize > 22 ? 13 : 11;

  return (
    <div
      style={{
        position: 'absolute',
        top: seed.row * cellSize + padding,
        left: seed.col * cellSize + padding,
        width: tileSize,
        height: tileSize,
        backgroundColor: seed.color,
        border: `${borderWidth}px ${borderStyle} ${borderColor}`,
        borderRadius: 6,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        pointerEvents: 'none', // Board handles pointer events
        zIndex: 10,
        boxShadow: isActive
          ? `0 0 0 3px white, 0 0 0 5px ${seed.color}`
          : isHint
          ? `0 0 0 3px white, 0 0 0 5px #FCD34D`
          : isPlaced
          ? `0 1px 3px rgba(0,0,0,0.2)`
          : `0 2px 6px rgba(0,0,0,0.25)`,
        transform: isActive ? 'scale(1.1)' : 'scale(1)',
        transition: 'transform 0.15s ease, box-shadow 0.15s ease',
      }}
      role="gridcell"
      aria-label={
        seed.area
          ? `${seed.area}-cell ${seed.shapeType} seed`
          : `free ${seed.shapeType} seed`
      }
    >
      {seed.area !== null && (
        <span
          style={{
            color: 'white',
            fontWeight: 700,
            fontSize,
            lineHeight: 1,
            fontFamily: 'Inter, -apple-system, sans-serif',
            textShadow: '0 1px 2px rgba(0,0,0,0.4)',
            letterSpacing: '-0.02em',
          }}
        >
          {seed.area}
        </span>
      )}
    </div>
  );
}
