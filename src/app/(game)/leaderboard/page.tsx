'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import type { LeaderboardEntry } from '@/types/game';

type TabType = 'daily' | 'alltime';

export default function LeaderboardPage() {
  const [tab, setTab] = useState<TabType>('daily');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [date, setDate] = useState<string>('');

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/leaderboard?type=${tab}`);
        const data = await res.json();
        setEntries(data.entries ?? []);
        setDate(data.date ?? '');
      } catch {
        setEntries([]);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [tab]);

  return (
    <div className="flex flex-col min-h-screen max-w-md mx-auto w-full">

      {/* Header */}
      <header className="flex items-center gap-3 px-4 py-4 border-b border-slate-200 bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <Link href="/" className="p-1 rounded-lg text-slate-500 hover:text-slate-800">
          <ChevronLeft size={22} />
        </Link>
        <h1 className="font-bold text-slate-800 text-lg">Leaderboard</h1>
      </header>

      {/* Tab switcher */}
      <div className="px-4 pt-4">
        <div className="flex gap-1 bg-slate-100 rounded-xl p-1">
          {(['daily', 'alltime'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className="flex-1 py-2 rounded-lg text-sm font-semibold transition-all"
              style={{
                background: tab === t ? 'white' : 'transparent',
                color: tab === t ? '#0F172A' : '#64748B',
                boxShadow: tab === t ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
              }}
            >
              {t === 'daily' ? '📅 Daily' : '🏆 All-Time'}
            </button>
          ))}
        </div>
        {tab === 'daily' && date && (
          <p className="text-xs text-slate-400 text-center mt-2">
            {new Date(date + 'T00:00:00').toLocaleDateString('en-BD', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
          </p>
        )}
      </div>

      {/* Table */}
      <div className="flex-1 px-4 py-3 space-y-2">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 border-2 border-teal-400 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : entries.length === 0 ? (
          <div className="text-center py-12 text-slate-400">
            <p className="text-3xl mb-2">🏜️</p>
            <p>No entries yet. Be the first!</p>
            <Link
              href="/play"
              className="inline-block mt-4 px-5 py-2 rounded-xl text-white text-sm font-semibold"
              style={{ background: '#5FB3B3' }}
            >
              Play now
            </Link>
          </div>
        ) : (
          entries.map((entry) => (
            <LeaderboardRow key={entry.userId} entry={entry} />
          ))
        )}
      </div>
    </div>
  );
}

function LeaderboardRow({ entry }: { entry: LeaderboardEntry }) {
  const rankIcon =
    entry.rank === 1 ? '🥇' : entry.rank === 2 ? '🥈' : entry.rank === 3 ? '🥉' : null;

  return (
    <div
      className="flex items-center gap-3 px-4 py-3 rounded-xl"
      style={{
        background:
          entry.rank <= 3
            ? 'linear-gradient(135deg, #F0FDFA, #ECFDF5)'
            : 'white',
        border: entry.rank <= 3 ? '1px solid #A7F3D0' : '1px solid #F1F5F9',
      }}
    >
      {/* Rank */}
      <div className="w-8 text-center">
        {rankIcon ? (
          <span className="text-xl">{rankIcon}</span>
        ) : (
          <span className="text-sm font-bold text-slate-400">#{entry.rank}</span>
        )}
      </div>

      {/* Avatar */}
      <div
        className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0"
        style={{ background: '#5FB3B3' }}
      >
        {entry.avatarUrl ? (
          <img src={entry.avatarUrl} alt="" className="w-full h-full rounded-full object-cover" />
        ) : (
          (entry.name ?? 'A')[0].toUpperCase()
        )}
      </div>

      {/* Name + country */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-slate-800 truncate">
          {entry.name ?? 'Anonymous'}
        </p>
        <p className="text-xs text-slate-400">
          {countryFlag(entry.country)} {entry.country}
        </p>
      </div>

      {/* Time */}
      <div className="text-right">
        <p
          className="text-sm font-bold text-slate-800"
          style={{ fontFamily: 'monospace', fontVariantNumeric: 'tabular-nums' }}
        >
          {formatMs(entry.timeMs)}
        </p>
        {entry.hintsUsed > 0 && (
          <p className="text-xs text-amber-500">💡×{entry.hintsUsed}</p>
        )}
      </div>
    </div>
  );
}

function formatMs(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function countryFlag(code: string): string {
  // Convert ISO country code to flag emoji
  return code
    .toUpperCase()
    .split('')
    .map((c) => String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 65))
    .join('');
}
