'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, LogOut } from 'lucide-react';

interface UserProfile {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  country: string;
  playsRemaining: number;
  hintsRemaining: number;
  totalGames: number;
  solvedGames: number;
  personalBestMs: number | null;
  averageTimeMs: number | null;
  createdAt: string;
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch('/api/user/profile');
        if (res.ok) setProfile(await res.json());
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-teal-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="flex flex-col min-h-screen max-w-md mx-auto w-full">
        <header className="flex items-center gap-3 px-4 py-4 border-b border-slate-200 bg-white/80 backdrop-blur-sm">
          <Link href="/" className="p-1 rounded-lg text-slate-500">
            <ChevronLeft size={22} />
          </Link>
          <h1 className="font-bold text-slate-800 text-lg">Profile</h1>
        </header>
        <div className="flex-1 flex flex-col items-center justify-center px-6 text-center space-y-4">
          <p className="text-4xl">👤</p>
          <p className="text-slate-600">Sign in to track your scores and appear on the leaderboard.</p>
          <Link
            href="/api/auth/signin"
            className="px-6 py-3 rounded-xl text-white font-semibold"
            style={{ background: '#5FB3B3' }}
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const winRate = profile.totalGames > 0
    ? Math.round((profile.solvedGames / profile.totalGames) * 100)
    : 0;

  return (
    <div className="flex flex-col min-h-screen max-w-md mx-auto w-full">
      <header className="flex items-center justify-between px-4 py-4 border-b border-slate-200 bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <Link href="/" className="p-1 rounded-lg text-slate-500">
          <ChevronLeft size={22} />
        </Link>
        <h1 className="font-bold text-slate-800 text-lg">Profile</h1>
        <Link
          href="/api/auth/signout"
          className="p-1 rounded-lg text-slate-400 hover:text-red-500"
        >
          <LogOut size={20} />
        </Link>
      </header>

      <div className="flex-1 px-4 py-5 space-y-4">

        {/* Avatar + name */}
        <div className="flex items-center gap-4">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl font-bold text-white"
            style={{ background: 'linear-gradient(135deg, #5FB3B3, #3B9B81)' }}
          >
            {(profile.name ?? 'A')[0].toUpperCase()}
          </div>
          <div>
            <p className="font-bold text-slate-800 text-lg">{profile.name ?? 'Anonymous'}</p>
            <p className="text-sm text-slate-400">{profile.email ?? profile.phone ?? ''}</p>
          </div>
        </div>

        {/* Credits card */}
        <div
          className="rounded-xl p-4 flex gap-4"
          style={{ background: 'linear-gradient(135deg, #F0FDFA, #ECFDF5)', border: '1px solid #A7F3D0' }}
        >
          <CreditItem
            label="Plays left"
            value={profile.playsRemaining === 999 ? '∞' : String(profile.playsRemaining)}
            icon="🎮"
          />
          <CreditItem label="Hints left" value={String(profile.hintsRemaining)} icon="💡" />
          <Link
            href="/shop"
            className="flex-1 flex flex-col items-center justify-center py-2 px-3 rounded-xl text-white text-xs font-bold"
            style={{ background: '#5FB3B3' }}
          >
            <span className="text-base">+</span>
            Buy plays
          </Link>
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-2 gap-3">
          <StatCard label="Personal Best" value={profile.personalBestMs ? formatMs(profile.personalBestMs) : '—'} mono />
          <StatCard label="Avg Time" value={profile.averageTimeMs ? formatMs(profile.averageTimeMs) : '—'} mono />
          <StatCard label="Games Played" value={String(profile.totalGames)} />
          <StatCard label="Win Rate" value={`${winRate}%`} />
        </div>

        {/* Recent games placeholder */}
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100">
            <p className="font-semibold text-slate-700 text-sm">Recent Games</p>
          </div>
          <div className="px-4 py-4 text-center text-slate-400 text-sm">
            {profile.totalGames === 0 ? 'No games yet. Play your first puzzle!' : 'Game history coming soon'}
          </div>
        </div>
      </div>
    </div>
  );
}

function CreditItem({ label, value, icon }: { label: string; value: string; icon: string }) {
  return (
    <div className="flex-1 text-center">
      <p className="text-2xl">{icon}</p>
      <p className="text-xl font-bold text-slate-800" style={{ fontVariantNumeric: 'tabular-nums' }}>{value}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  );
}

function StatCard({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-xl bg-white border border-slate-200 px-4 py-3">
      <p className="text-xs text-slate-400">{label}</p>
      <p
        className="text-xl font-bold text-slate-800 mt-0.5"
        style={mono ? { fontFamily: 'monospace', fontVariantNumeric: 'tabular-nums' } : {}}
      >
        {value}
      </p>
    </div>
  );
}

function formatMs(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}
