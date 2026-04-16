'use client';

/**
 * /play — The main game board page.
 * Fetches today's puzzle, manages session, shows timer + board + controls.
 */

import React, { useEffect, useState, useCallback } from 'react';
import { useGameStore } from '@/lib/store/gameStore';
import GameBoard from '@/components/game/GameBoard';
import Timer from '@/components/game/Timer';
import Legend from '@/components/game/Legend';
import WinModal from '@/components/game/WinModal';
import PaywallModal from '@/components/game/PaywallModal';
import type { Puzzle } from '@/types/game';
import type { PlayerShape } from '@/types/game';
import type { PackType, PaymentMethod } from '@/types/game';
import Link from 'next/link';
import { RotateCcw, Lightbulb, ChevronLeft } from 'lucide-react';

export default function PlayPage() {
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

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [solution, setSolution] = useState<PlayerShape[]>([]);
  const [rank, setRank] = useState<number | null>(null);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [hintsLeft, setHintsLeft] = useState(1);
  const [gameComplete, setGameComplete] = useState(false);

  // Load today's puzzle on mount
  useEffect(() => {
    async function loadTodayPuzzle() {
      try {
        const res = await fetch('/api/puzzle/start', { method: 'POST' });
        if (res.status === 402) {
          setPaywallOpen(true);
          setLoading(false);
          return;
        }
        if (!res.ok) {
          const data = await res.json();
          setError(data.error ?? 'Failed to load puzzle');
          setLoading(false);
          return;
        }
        const data = await res.json();
        loadPuzzle(data.puzzle as Puzzle, data.gameId as string);
        setSolution(data.solution ?? []);
        setHintsLeft(data.hintsLeft ?? 1);
        setLoading(false);
      } catch (err) {
        setError('Network error. Please try again.');
        setLoading(false);
      }
    }
    loadTodayPuzzle();
    return () => resetGame();
  }, []);

  // Submit score when puzzle is won
  useEffect(() => {
    if (status === 'won' && !gameComplete && puzzle) {
      setGameComplete(true);
      submitScore();
    }
  }, [status]);

  async function submitScore() {
    if (!puzzle) return;
    try {
      const res = await fetch('/api/game/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameId: useGameStore.getState().gameId,
          timeMs: elapsedMs,
          hintsUsed,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setRank(data.rank ?? null);
      }
    } catch {
      // Non-critical — score submission failure shouldn't break the UI
    }
  }

  const handleHint = useCallback(() => {
    if (hintsLeft <= 0) return;
    requestHint(solution);
    setHintsLeft((h) => Math.max(0, h - 1));
  }, [hintsLeft, solution, requestHint]);

  const handlePlayAgain = useCallback(() => {
    resetGame();
    setGameComplete(false);
    setRank(null);
    // Reload page to get fresh puzzle session (extra play)
    window.location.reload();
  }, [resetGame]);

  const handleShare = useCallback(async () => {
    const today = new Date().toLocaleDateString('en-BD', {
      timeZone: 'Asia/Dhaka',
      month: 'short',
      day: 'numeric',
    });
    const time = formatMs(elapsedMs);
    const text = `ShapeFit Daily · ${today}\n⏱ ${time}${rank ? ` · #${rank}` : ''}\nPlay at shapefit.app`;

    try {
      if (navigator.share) {
        await navigator.share({ title: 'ShapeFit Daily', text });
      } else {
        await navigator.clipboard.writeText(text);
        alert('Result copied to clipboard!');
      }
    } catch {
      // User cancelled share
    }
  }, [elapsedMs, rank]);

  const handlePurchase = useCallback(
    async (pack: PackType, method: PaymentMethod) => {
      const res = await fetch('/api/payment/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pack, method }),
      });
      const data = await res.json();
      if (data.redirectUrl) {
        window.location.href = data.redirectUrl;
      }
    },
    [],
  );

  // ── Render states ──────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-3 border-teal-400 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-slate-500 text-sm">Loading today's puzzle…</p>
        </div>
      </div>
    );
  }

  if (error || (!puzzle && !paywallOpen)) {
    return (
      <div className="flex-1 flex items-center justify-center px-6">
        <div className="text-center space-y-4">
          <p className="text-slate-600">{error ?? 'No puzzle available today.'}</p>
          <Link
            href="/"
            className="inline-block px-6 py-3 rounded-xl text-white font-semibold"
            style={{ background: '#5FB3B3' }}
          >
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen max-w-md mx-auto w-full">

      {/* Top bar */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-white/80 backdrop-blur-sm sticky top-0 z-20">
        <Link href="/" className="p-1 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100">
          <ChevronLeft size={22} />
        </Link>

        <Timer />

        <div className="flex items-center gap-1">
          <span className="text-xs text-slate-400 font-medium">
            {shapes.length}/{puzzle?.seeds.length ?? 0}
          </span>
        </div>
      </header>

      {/* Board area */}
      <div className="flex-1 flex flex-col justify-center px-4 py-3 gap-3">
        {puzzle && <GameBoard />}

        {/* Action buttons */}
        <div className="flex gap-3 justify-center mt-2">
          <PillButton
            onClick={undo}
            disabled={undoStack.length === 0}
            icon={<RotateCcw size={17} />}
            label="Undo"
            aria-label="Undo last action"
          />
          <PillButton
            onClick={handleHint}
            disabled={hintsLeft <= 0 || status === 'won'}
            icon={<Lightbulb size={17} />}
            label={hintsLeft > 0 ? `Hint (${hintsLeft})` : 'No hints'}
            accent
            aria-label="Use a hint"
          />
        </div>

        {/* Legend */}
        <Legend />
      </div>

      {/* Win modal */}
      <WinModal
        open={status === 'won'}
        timeMs={elapsedMs}
        rank={rank}
        onPlayAgain={handlePlayAgain}
        onShare={handleShare}
      />

      {/* Paywall modal */}
      <PaywallModal
        open={paywallOpen}
        onClose={() => setPaywallOpen(false)}
        onPurchase={handlePurchase}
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
  ...rest
}: {
  onClick: () => void;
  disabled: boolean;
  icon: React.ReactNode;
  label: string;
  accent?: boolean;
} & React.AriaAttributes) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all active:scale-95"
      style={{
        height: 44,
        background: disabled
          ? '#F1F5F9'
          : accent
          ? '#5FB3B3'
          : 'white',
        color: disabled ? '#94A3B8' : accent ? 'white' : '#0F172A',
        border: disabled ? '1px solid #E2E8F0' : accent ? 'none' : '1px solid #CBD5E1',
        boxShadow: disabled ? 'none' : '0 1px 3px rgba(0,0,0,0.08)',
      }}
      {...rest}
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
