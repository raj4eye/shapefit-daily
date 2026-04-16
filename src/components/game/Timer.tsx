'use client';

/**
 * Timer — displays elapsed time in MM:SS.ms format with ms precision.
 * Pauses when the window loses focus.
 */

import React, { useEffect, useRef } from 'react';
import { useGameStore } from '@/lib/store/gameStore';

interface TimerProps {
  className?: string;
}

export default function Timer({ className = '' }: TimerProps) {
  const { status, startedAt, elapsedMs, tick } = useGameStore();
  const rafRef = useRef<number | null>(null);
  const pausedAt = useRef<number | null>(null);
  const pauseOffset = useRef<number>(0);

  useEffect(() => {
    if (status !== 'playing') {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }

    function loop() {
      tick(Date.now() - pauseOffset.current);
      rafRef.current = requestAnimationFrame(loop);
    }
    rafRef.current = requestAnimationFrame(loop);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [status, tick]);

  // Pause on blur, resume on focus
  useEffect(() => {
    function onBlur() {
      if (status === 'playing') {
        pausedAt.current = Date.now();
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
      }
    }
    function onFocus() {
      if (status === 'playing' && pausedAt.current !== null) {
        pauseOffset.current += Date.now() - pausedAt.current;
        pausedAt.current = null;
        function loop() {
          tick(Date.now() - pauseOffset.current);
          rafRef.current = requestAnimationFrame(loop);
        }
        rafRef.current = requestAnimationFrame(loop);
      }
    }
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, [status, tick]);

  return (
    <div
      className={`flex items-center gap-2 ${className}`}
      role="timer"
      aria-label={`Elapsed time: ${formatTime(elapsedMs)}`}
      aria-live="off"
    >
      <span
        style={{
          fontVariantNumeric: 'tabular-nums',
          fontFamily: "'SF Mono', 'Roboto Mono', 'Courier New', monospace",
          fontSize: 22,
          fontWeight: 600,
          letterSpacing: '-0.02em',
          color: status === 'won' ? '#059669' : '#0F172A',
        }}
      >
        {formatTime(elapsedMs)}
      </span>
    </div>
  );
}

export function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const centiseconds = Math.floor((ms % 1000) / 10);

  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  const cs = String(centiseconds).padStart(2, '0');

  return `${mm}:${ss}.${cs}`;
}
