'use client';

/**
 * Legend — explains the game rules and shape types below the board.
 */

import React from 'react';

export default function Legend() {
  return (
    <div
      className="px-4 py-3 rounded-xl text-xs text-slate-600 space-y-2"
      style={{ background: '#F8FAFC', border: '1px solid #E2E8F0' }}
      aria-label="Game legend"
    >
      <p className="font-semibold text-slate-700">How to play</p>
      <p>Tap a seed tile, then drag outward to draw its rectangle. Fill every cell.</p>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 mt-1">
        <LegendItem border="solid"    label="Square"    example="■" />
        <LegendItem border="solid"    label="Tall rect"  example="▮" />
        <LegendItem border="solid"    label="Wide rect"  example="▬" />
        <LegendItem border="dashed"   label="Any shape"  example="⬜" />
      </div>
      <p className="text-slate-500">
        A number on a seed = the exact area (cell count) its shape must be.
      </p>
    </div>
  );
}

function LegendItem({
  border,
  label,
  example,
}: {
  border: 'solid' | 'dashed';
  label: string;
  example: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <span
        className="inline-flex items-center justify-center w-5 h-5 text-xs rounded"
        style={{
          border: `2px ${border} #5FB3B3`,
          background: 'rgba(95,179,179,0.12)',
          color: '#5FB3B3',
        }}
      >
        {example}
      </span>
      <span>{label}</span>
    </div>
  );
}
