'use client';

/**
 * /demo — Fully client-side demo. No database, no auth, no API calls.
 * Generates a fresh puzzle in the browser and lets you play immediately.
 */

import React, { useEffect, useState, useCallback } from 'react';
import { useGameStore } from '@/lib/store/gameStore';
import GameBoard from '@/components/game/GameBoard';
import Timer from '@/components/game/Timer';
import Legend from '@/components/game/Legend';
import WinModal from '@/components/game/WinModal';
import { generatePuzzle } from '@/lib/game/generator';
import type { Difficulty, PlayerShape, Puzzle } from '@/types/game';
import { RotateCcw, Lightbulb, RefreshCw, ChevronLeft } from 'lucide-react';
import Link from 'next/link';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

export default function DemoPage() {
  const {
    puzzle,
    status,
    shapes,
    undoStack,
    hintsUsed,
    elapsedMs,
    loadPuzzle,
    undo,
    requestHint,
    resetGame,
  } = useGameStore();

  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [solution, setSolution] = useState<PlayerShape[]>([]);
  const [hintsLeft, setHintsLeft] = useState(3); // more generous in demo
  const [generating, setGenerating] = useState(false);
  const [gameComplete, setGameComplete] = useState(false);

  function newPuzzle(diff: Difficulty) {
    setGenerating(true);
    setHintsLeft(3);
    setGameComplete(false);

    // Run generator in a microtask so UI can update
    setTimeout(() => {
      const gen = generatePuzzle(diff);
      const fakePuzzle: Puzzle = {
        id: `demo-${Date.now()}`,
        date: new Date().toISOString().split('T')[0],
        rows: gen.rows,
        cols: gen.cols,
        seeds: gen.seeds,
        difficulty: diff,
      };
      setSolution(gen.solution);
      loadPuzzle(fakePuzzle, 'demo-game');
      setGenerating(false);
    }, 10);
  }

  // Generate first puzzle on mount
  useEffect(() => {
    newPuzzle('medium');
    return () => resetGame();
  }, []);

  // Watch for win
  useEffect(() => {
    if (status === 'won' && !gameComplete) {
      setGameComplete(true);
    }
  }, [status, gameComplete]);

  const handleHint = useCallback(() => {
    if (hintsLeft <= 0) return;
    requestHint(solution);
    setHintsLeft((h) => Math.max(0, h - 1));
  }, [hintsLeft, solution, requestHint]);

  const handlePlayAgain = useCallback(() => {
    newPuzzle(difficulty);
  }, [difficulty]);

  const handleShare = useCallback(async () => {
    const text = `I solved ShapeFit Daily in ${formatMs(elapsedMs)}! 🧩 Try it at /play`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'ShapeFit Daily', text });
      } else {
        await navigator.clipboard.writeText(text);
        alert('Result copied!');
      }
    } catch { /* user cancelled */ }
  }, [elapsedMs]);

  if (generating || !puzzle) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <div className="spinner w-10 h-10 mx-auto mb-3" />
          <p className="text-slate-500 text-sm">Generating puzzle…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen max-w-md mx-auto w-full">

      {/* Top bar */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-white/80 backdrop-blur-sm sticky top-0 z-20">
        <Link href="/" className="p-1 rounded-lg text-slate-500 hover:text-slate-800">
          <ChevronLeft size={22} />
        </Link>

        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-amber-600 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
            DEMO
          </span>
          <Timer />
        </div>

        <div className="flex items-center gap-1 text-xs text-slate-400 font-medium">
          {shapes.length}/{puzzle.seeds.length}
        </div>
      </header>

      {/* Difficulty picker */}
      <div className="flex gap-1 mx-4 mt-3 bg-slate-100 rounded-xl p-1">
        {DIFFICULTIES.map((d) => (
          <button
            key={d}
            onClick={() => {
              setDifficulty(d);
              newPuzzle(d);
            }}
            className="flex-1 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all"
            style={{
              background: difficulty === d ? 'white' : 'transparent',
              color: difficulty === d ? '#0F172A' : '#64748B',
              boxShadow: difficulty === d ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
            }}
          >
            {d}
          </button>
        ))}
      </div>

      {/* Board */}
      <div className="flex-1 flex flex-col justify-center px-4 py-3 gap-3">
        <GameBoard />

        {/* Action buttons */}
        <div className="flex gap-3 justify-center mt-2">
          <PillButton
            onClick={undo}
            disabled={undoStack.length === 0}
            icon={<RotateCcw size={16} />}
            label="Undo"
          />
          <PillButton
            onClick={handleHint}
            disabled={hintsLeft <= 0 || status === 'won'}
            icon={<Lightbulb size={16} />}
            label={hintsLeft > 0 ? `Hint (${hintsLeft})` : 'No hints'}
            accent
          />
          <PillButton
            onClick={() => newPuzzle(difficulty)}
            disabled={generating}
            icon={<RefreshCw size={16} />}
            label="New"
          />
        </div>

        <Legend />

        <p className="text-center text-xs text-slate-400 pb-2">
          Demo mode — puzzles generated in-browser, no account needed.{' '}
          <Link href="/play" className="text-teal-600 font-medium">
            Play the real daily →
          </Link>
        </p>
      </div>

      <WinModal
        open={status === 'won'}
        timeMs={elapsedMs}
        rank={null}
        onPlayAgain={handlePlayAgain}
        onShare={handleShare}
      />
    </div>
  );
}

function PillButton({
  onClick,
  disabled,
  icon,
  label,
  accent,
}: {
  onClick: () => void;
  disabled: boolean;
  icon: React.ReactNode;
  label: string;
  accent?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold transition-all active:scale-95"
      style={{
        height: 44,
        background: disabled ? '#F1F5F9' : accent ? '#5FB3B3' : 'white',
        color: disabled ? '#94A3B8' : accent ? 'white' : '#0F172A',
        border: disabled ? '1px solid #E2E8F0' : accent ? 'none' : '1px solid #CBD5E1',
        boxShadow: disabled ? 'none' : '0 1px 3px rgba(0,0,0,0.08)',
      }}
    >
      {icon}
      {label}
    </button>
  );
}

function formatMs(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const ss = s % 60;
  const cs = Math.floor((ms % 1000) / 10);
  return `${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}
