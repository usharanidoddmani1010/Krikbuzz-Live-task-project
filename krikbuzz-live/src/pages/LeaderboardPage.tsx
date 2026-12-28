import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { LeaderboardEntryDTO } from '../../shared/types.ts';
import { apiRequest } from '../lib/api.ts';

export function LeaderboardPage() {
  const [range, setRange] = useState<'overall' | 'weekly'>('overall');
  const [entries, setEntries] = useState<LeaderboardEntryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiRequest<{ entries: LeaderboardEntryDTO[] }>(`/api/predictions/leaderboard?range=${range}`)
      .then((res) => {
        if (active) setEntries(res.entries);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load leaderboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [range]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold text-white">Leaderboard</h1>
          <p className="text-sm text-[#8E98A8] mt-1">
            Rankings calculated strictly from verified prediction records.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#11151B] border border-[#242B35]">
          {(['overall', 'weekly'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setRange(tab)}
              className={`px-4 py-1.5 rounded-md text-xs font-semibold capitalize cursor-pointer transition-colors ${
                range === tab ? 'bg-[#1F2937] text-white' : 'text-[#8E98A8] hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl bg-[#11151B] border border-[#242B35] overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-[#8E98A8]">Loading standings…</div>
        ) : error ? (
          <div className="p-10 text-center text-sm text-[#EF4444]">{error}</div>
        ) : entries.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <h2 className="text-base font-semibold text-white">No ranked predictions yet</h2>
            <p className="text-xs text-[#8E98A8] max-w-md mx-auto">
              Standings update automatically as registered fans submit predictions and live match outcomes settle.
            </p>
            <Link
              to="/predictions"
              className="inline-block px-4 py-2 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-xs font-semibold text-white"
            >
              Make First Prediction
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E2530] text-xs text-[#8E98A8]">
                  <th className="py-3 px-4 w-16 font-mono">Rank</th>
                  <th className="py-3 px-4">Player</th>
                  <th className="py-3 px-4 text-right font-mono">Correct</th>
                  <th className="py-3 px-4 text-right font-mono">Total</th>
                  <th className="py-3 px-4 text-right font-mono">Accuracy</th>
                  <th className="py-3 px-4 text-right font-mono">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1B222B]">
                {entries.map((entry) => (
                  <tr key={entry.userId} className="hover:bg-[#161B22]/50 transition-colors">
                    <td className="py-3 px-4 font-mono text-sm font-semibold tabular-nums text-[#C9D1D9]">
                      {entry.rank}
                    </td>
                    <td className="py-3 px-4 text-sm font-medium text-white">{entry.userName}</td>
                    <td className="py-3 px-4 text-right font-mono text-sm tabular-nums text-[#C9D1D9]">
                      {entry.correctPredictions}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-sm tabular-nums text-[#8E98A8]">
                      {entry.totalPredictions}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-sm tabular-nums text-[#22C55E]">
                      {entry.accuracy.toFixed(1)}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-sm font-bold tabular-nums text-white">
                      {entry.points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
