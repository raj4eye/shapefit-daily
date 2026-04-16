import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/options';
import { prisma } from '@/lib/db/prisma';
import { format } from 'date-fns-tz';
import type { Difficulty } from '@/types/game';
import AdminPuzzleGenerator from '@/components/game/AdminPuzzleGenerator';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const session = await getServerSession(authOptions);

  // Guard: must be admin
  if (!session?.user?.email) {
    redirect('/api/auth/signin?callbackUrl=/admin');
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { isAdmin: true },
  });

  if (!user?.isAdmin) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center px-6">
          <p className="text-4xl mb-3">🚫</p>
          <p className="text-slate-600 font-semibold">Admin access required.</p>
          <Link href="/" className="mt-4 inline-block text-teal-600 underline">
            Back to home
          </Link>
        </div>
      </div>
    );
  }

  // Fetch stats
  const now = new Date();
  const todayStr = format(now, 'yyyy-MM-dd', { timeZone: 'Asia/Dhaka' });

  const [totalUsers, todaySolvers, totalTransactions, pendingTransactions, recentPuzzles] =
    await Promise.all([
      prisma.user.count(),
      prisma.game.count({ where: { puzzle: { date: todayStr }, solved: true } }),
      prisma.transaction.count(),
      prisma.transaction.count({ where: { status: 'pending' } }),
      prisma.puzzle.findMany({
        orderBy: { generatedAt: 'desc' },
        take: 7,
        select: { id: true, date: true, difficulty: true, generatedAt: true, _count: { select: { games: true } } },
      }),
    ]);

  return (
    <div className="flex flex-col min-h-screen max-w-2xl mx-auto w-full px-4 py-6 space-y-6">

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-800">Admin Dashboard</h1>
        <Link href="/" className="text-sm text-teal-600 underline">← Home</Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3">
        <StatBox label="Total Users" value={totalUsers} />
        <StatBox label="Today's Solvers" value={todaySolvers} />
        <StatBox label="Transactions" value={totalTransactions} />
        <StatBox label="Pending Payments" value={pendingTransactions} highlight={pendingTransactions > 0} />
      </div>

      {/* Puzzle generator */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="font-bold text-slate-800">Generate Puzzle</h2>
          <p className="text-sm text-slate-500">Manually trigger puzzle generation for a specific date.</p>
        </div>
        <div className="px-5 py-4">
          <AdminPuzzleGenerator />
        </div>
      </div>

      {/* Recent puzzles */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="font-bold text-slate-800">Recent Puzzles</h2>
        </div>
        <div className="divide-y divide-slate-100">
          {recentPuzzles.map((p) => (
            <div key={p.id} className="px-5 py-3 flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-800 text-sm">{p.date}</p>
                <p className="text-xs text-slate-400 capitalize">{p.difficulty}</p>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold text-slate-700">{p._count.games} plays</p>
                <p className="text-xs text-slate-400">
                  {format(new Date(p.generatedAt), 'HH:mm', { timeZone: 'Asia/Dhaka' })}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Cron trigger */}
      <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
        <h2 className="font-bold text-slate-800 mb-2">Cron Jobs</h2>
        <p className="text-sm text-slate-500 mb-3">
          Puzzle generation runs automatically at 00:00 Asia/Dhaka via Vercel Cron.
        </p>
        <code className="text-xs bg-slate-100 px-2 py-1 rounded">
          GET /api/cron/generate-daily-puzzle
        </code>
      </div>
    </div>
  );
}

function StatBox({
  label,
  value,
  highlight,
}: {
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <div
      className="rounded-xl px-4 py-4 border"
      style={{
        background: highlight ? '#FFF7ED' : 'white',
        borderColor: highlight ? '#FED7AA' : '#E2E8F0',
      }}
    >
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-3xl font-black text-slate-900 mt-1">{value.toLocaleString()}</p>
    </div>
  );
}
