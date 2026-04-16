'use client';

/**
 * WinModal — shown when the player completes the puzzle.
 * Includes confetti animation, final time, rank, and share/play-again CTAs.
 */

import React, { useEffect, useRef, useState } from 'react';
import { formatTime } from './Timer';
import { useGameStore } from '@/lib/store/gameStore';

interface WinModalProps {
  open: boolean;
  timeMs: number;
  rank: number | null;
  onPlayAgain: () => void;
  onShare: () => void;
}

export default function WinModal({
  open,
  timeMs,
  rank,
  onPlayAgain,
  onShare,
}: WinModalProps) {
  const confettiTriggered = useRef(false);
  const [copied, setCopied] = useState(false);
  const { hintsUsed } = useGameStore();

  useEffect(() => {
    if (open && !confettiTriggered.current) {
      confettiTriggered.current = true;
      triggerConfetti();
    }
    if (!open) confettiTriggered.current = false;
  }, [open]);

  if (!open) return null;

  const rankLabel = rank
    ? rank === 1
      ? '🥇 #1 Today!'
      : rank <= 3
      ? `🏆 Top 3 — #${rank}`
      : `#${rank} on leaderboard`
    : 'Score submitted!';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Puzzle solved"
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />

      {/* Modal card */}
      <div
        className="relative z-10 w-full max-w-sm mx-4 mb-4 sm:mb-0 rounded-2xl overflow-hidden shadow-2xl"
        style={{ background: '#FFFFFF' }}
      >
        {/* Green header */}
        <div
          className="flex flex-col items-center pt-8 pb-6 px-6"
          style={{ background: 'linear-gradient(135deg, #059669, #10B981)' }}
        >
          <div className="text-5xl mb-2">🎉</div>
          <h2 className="text-white text-2xl font-bold tracking-tight">
            Puzzle Solved!
          </h2>
          <p className="text-emerald-100 text-sm mt-1">{rankLabel}</p>
        </div>

        {/* Stats */}
        <div className="px-6 py-5 space-y-3">
          <StatRow label="Your time" value={formatTime(timeMs)} highlight />
          <StatRow label="Hints used" value={String(hintsUsed)} />
          <StatRow
            label="Puzzle date"
            value={new Date().toLocaleDateString('en-BD', {
              timeZone: 'Asia/Dhaka',
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            })}
          />
        </div>

        {/* Share card */}
        <ShareCard timeMs={timeMs} rank={rank} hintsUsed={hintsUsed} />

        {/* CTAs */}
        <div className="px-6 pb-6 flex gap-3">
          <button
            onClick={onShare}
            className="flex-1 py-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 active:bg-slate-100 transition-colors"
          >
            Share Result
          </button>
          <button
            onClick={onPlayAgain}
            className="flex-1 py-3 rounded-xl text-sm font-semibold text-white transition-colors"
            style={{ background: '#5FB3B3' }}
          >
            Play Again
          </button>
        </div>
      </div>
    </div>
  );
}

function StatRow({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="flex justify-between items-center">
      <span className="text-sm text-slate-500">{label}</span>
      <span
        className={`text-sm font-bold ${highlight ? 'text-emerald-600 text-lg' : 'text-slate-800'}`}
        style={highlight ? { fontVariantNumeric: 'tabular-nums', fontFamily: 'monospace' } : {}}
      >
        {value}
      </span>
    </div>
  );
}

function ShareCard({
  timeMs,
  rank,
  hintsUsed,
}: {
  timeMs: number;
  rank: number | null;
  hintsUsed: number;
}) {
  const today = new Date().toLocaleDateString('en-BD', {
    timeZone: 'Asia/Dhaka',
    month: 'short',
    day: 'numeric',
  });
  const hintEmoji = hintsUsed === 0 ? '💡✨' : `💡×${hintsUsed}`;
  const rankStr = rank ? `#${rank}` : '';

  return (
    <div
      id="share-card"
      className="mx-6 mb-4 p-4 rounded-xl text-center"
      style={{ background: '#F0FDF4', border: '1px solid #BBF7D0' }}
    >
      <p className="text-sm font-bold text-emerald-800">ShapeFit Daily · {today}</p>
      <p
        className="text-2xl font-bold text-emerald-900 my-1"
        style={{ fontFamily: 'monospace', fontVariantNumeric: 'tabular-nums' }}
      >
        {formatTime(timeMs)}
      </p>
      {rankStr && (
        <p className="text-xs text-emerald-700">
          {rankStr} {hintEmoji}
        </p>
      )}
    </div>
  );
}

async function triggerConfetti() {
  try {
    const confetti = (await import('canvas-confetti')).default;
    confetti({
      particleCount: 120,
      spread: 80,
      origin: { y: 0.5 },
      colors: ['#5FB3B3', '#2E8B57', '#7C3AED', '#F97316', '#38BDF8'],
    });
    setTimeout(() => {
      confetti({
        particleCount: 60,
        angle: 60,
        spread: 55,
        origin: { x: 0, y: 0.6 },
      });
      confetti({
        particleCount: 60,
        angle: 120,
        spread: 55,
        origin: { x: 1, y: 0.6 },
      });
    }, 300);
  } catch {
    // canvas-confetti not available — skip gracefully
  }
}
