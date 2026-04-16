import Link from 'next/link';
import type { Metadata } from 'next';
import { prisma } from '@/lib/db/prisma';
import { toZonedTime, format } from 'date-fns-tz';

export const metadata: Metadata = { title: 'ShapeFit Daily — Home' };

export const dynamic = 'force-dynamic';

async function getTodayStats() {
  try {
    const now = toZonedTime(new Date(), 'Asia/Dhaka');
    const dateStr = format(now, 'yyyy-MM-dd', { timeZone: 'Asia/Dhaka' });

    const puzzle = await prisma.puzzle.findUnique({ where: { date: dateStr } });
    const solverCount = puzzle
      ? await prisma.game.count({
          where: { puzzleId: puzzle.id, solved: true, countsForRanking: true },
        })
      : 0;

    const topGame = puzzle
      ? await prisma.game.findFirst({
          where: { puzzleId: puzzle.id, solved: true, countsForRanking: true },
          orderBy: { timeMs: 'asc' },
          include: { user: { select: { name: true } } },
        })
      : null;

    return { dateStr, puzzle, solverCount, topGame };
  } catch {
    return { dateStr: 'today', puzzle: null, solverCount: 0, topGame: null };
  }
}

export default async function HomePage() {
  const { dateStr, puzzle, solverCount, topGame } = await getTodayStats();

  const formattedDate = dateStr !== 'today'
    ? new Date(dateStr + 'T00:00:00').toLocaleDateString('en-BD', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      })
    : 'Today';

  return (
    <main className="flex flex-col items-center px-4 pt-8 pb-24 max-w-md mx-auto w-full">

      {/* Logo / header */}
      <div className="mb-8 text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
          style={{ background: 'linear-gradient(135deg, #5FB3B3, #3B9B81)' }}>
          <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
            <rect x="2" y="2" width="14" height="14" rx="3" fill="white" fillOpacity="0.9"/>
            <rect x="20" y="2" width="14" height="8" rx="2" fill="white" fillOpacity="0.7"/>
            <rect x="2" y="20" width="8" height="14" rx="2" fill="white" fillOpacity="0.7"/>
            <rect x="14" y="14" width="20" height="20" rx="3" fill="white" fillOpacity="0.5"/>
          </svg>
        </div>
        <h1 className="text-3xl font-bold text-slate-800 tracking-tight">ShapeFit Daily</h1>
        <p className="text-slate-500 mt-1 text-sm">The grid-packing puzzle. Race the clock.</p>
      </div>

      {/* Today's puzzle card */}
      <div className="w-full rounded-2xl overflow-hidden shadow-sm border border-slate-200 mb-5"
        style={{ background: 'white' }}>

        <div className="px-5 py-4 border-b border-slate-100 flex justify-between items-center">
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Today's Puzzle</p>
            <p className="text-base font-bold text-slate-800 mt-0.5">{formattedDate}</p>
          </div>
          <DifficultyBadge difficulty={puzzle?.difficulty ?? 'medium'} />
        </div>

        <div className="px-5 py-5 flex gap-6">
          <Stat label="Solvers" value={String(solverCount)} />
          {topGame && (
            <Stat
              label="Best time"
              value={formatMs(topGame.timeMs ?? 0)}
              sub={topGame.user.name ?? 'Anonymous'}
            />
          )}
          <Stat
            label="Grid"
            value={puzzle ? `${puzzle.cols}×${puzzle.rows}` : '—'}
          />
        </div>

        <div className="px-5 pb-5">
          <Link
            href="/play"
            className="block w-full py-4 rounded-xl text-center text-white font-bold text-base shadow-md active:scale-95 transition-transform"
            style={{ background: 'linear-gradient(135deg, #5FB3B3, #3B9B81)' }}
          >
            Play Today's Puzzle
          </Link>
        </div>
      </div>

      {/* Quick links */}
      <div className="w-full grid grid-cols-2 gap-3">
        <QuickLink href="/demo" icon="🎮" label="Try Demo (no login)" />
        <QuickLink href="/leaderboard" icon="🏆" label="Leaderboard" />
        <QuickLink href="/profile" icon="👤" label="My Profile" />
        <QuickLink href="/shop" icon="💳" label="Buy Plays" />
        <QuickLink
          href="https://github.com"
          icon="📖"
          label="How to Play"
          external
        />
      </div>

      {/* Footer */}
      <p className="mt-12 text-xs text-slate-400 text-center">
        Resets daily at midnight · Dhaka time
      </p>
    </main>
  );
}

function DifficultyBadge({ difficulty }: { difficulty: string }) {
  const colors: Record<string, string> = {
    easy:   '#10B981',
    medium: '#F59E0B',
    hard:   '#EF4444',
  };
  return (
    <span
      className="px-2.5 py-1 rounded-full text-xs font-bold text-white capitalize"
      style={{ background: colors[difficulty] ?? '#94A3B8' }}
    >
      {difficulty}
    </span>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <p className="text-xs text-slate-400">{label}</p>
      <p className="text-lg font-bold text-slate-800" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {value}
      </p>
      {sub && <p className="text-xs text-slate-500 truncate max-w-[80px]">{sub}</p>}
    </div>
  );
}

function QuickLink({
  href,
  icon,
  label,
  external,
}: {
  href: string;
  icon: string;
  label: string;
  external?: boolean;
}) {
  const props = external
    ? { target: '_blank', rel: 'noopener noreferrer' }
    : {};

  return (
    <Link
      href={href}
      className="flex items-center gap-3 px-4 py-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:bg-slate-100 transition-colors"
      {...props}
    >
      <span className="text-xl">{icon}</span>
      <span className="text-sm font-medium text-slate-700">{label}</span>
    </Link>
  );
}

function formatMs(ms: number): string {
  if (!ms) return '—';
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const ss = s % 60;
  return `${m}:${String(ss).padStart(2, '0')}`;
}
