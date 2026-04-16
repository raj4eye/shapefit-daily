'use client';

import React, { useState } from 'react';
import type { Difficulty } from '@/types/game';

export default function AdminPuzzleGenerator() {
  const [date, setDate] = useState(() => {
    const d = new Date();
    return d.toISOString().split('T')[0];
  });
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  async function generate() {
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch('/api/cron/generate-daily-puzzle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date, difficulty, adminOverride: true }),
      });
      const data = await res.json();
      setResult(res.ok ? `Generated: ${data.puzzleId}` : `Error: ${data.error}`);
    } catch {
      setResult('Network error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-slate-500 font-medium block mb-1">Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-teal-400"
          />
        </div>
        <div>
          <label className="text-xs text-slate-500 font-medium block mb-1">Difficulty</label>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as Difficulty)}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-teal-400"
          >
            <option value="easy">Easy (5×6)</option>
            <option value="medium">Medium (6×7)</option>
            <option value="hard">Hard (7×8)</option>
          </select>
        </div>
      </div>
      <button
        onClick={generate}
        disabled={loading}
        className="w-full py-2.5 rounded-xl text-white text-sm font-semibold disabled:opacity-60"
        style={{ background: '#5FB3B3' }}
      >
        {loading ? 'Generating…' : 'Generate Puzzle'}
      </button>
      {result && (
        <p className={`text-sm px-3 py-2 rounded-lg ${result.startsWith('Error') ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>
          {result}
        </p>
      )}
    </div>
  );
}
