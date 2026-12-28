import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { PredictionCategory, PredictionDTO } from '../../shared/types.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useLiveMatch } from '../context/MatchContext.tsx';
import { apiRequest } from '../lib/api.ts';

const RUN_BUCKETS = ['Under 140', '140-159', '160-179', '180-199', '200+'];
const DISMISSAL_OPTIONS = ['Caught', 'Bowled', 'LBW', 'Run out'];

export function PredictionsPage() {
  const { user, refreshUser } = useAuth();
  const { match, squads } = useLiveMatch();
  const [predictions, setPredictions] = useState<PredictionDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState<PredictionCategory | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [winnerChoice, setWinnerChoice] = useState('');
  const [runsChoice, setRunsChoice] = useState('160-179');
  const [wicketChoice, setWicketChoice] = useState('Caught');
  const [pomChoice, setPomChoice] = useState('');

  useEffect(() => {
    if (match) {
      setWinnerChoice((prev) => prev || match.teamA.name);
    }
    if (squads && squads.teamA.length > 0) {
      setPomChoice((prev) => prev || squads.teamA[0].name);
    }
  }, [match, squads]);

  const loadPredictions = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ predictions: PredictionDTO[] }>('/api/predictions');
      setPredictions(res.predictions);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPredictions();
  }, [user]);

  const submitPrediction = async (category: PredictionCategory, choice: string) => {
    if (!match || !choice) return;
    setSubmitting(category);
    setFeedback(null);
    try {
      await apiRequest('/api/predictions', {
        method: 'POST',
        body: JSON.stringify({ matchId: match.id, category, choice }),
      });
      setFeedback({ type: 'ok', text: `Prediction locked: ${choice}` });
      await loadPredictions();
      await refreshUser();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Could not save prediction.' });
    } finally {
      setSubmitting(null);
    }
  };

  const allPlayers = squads ? [...squads.teamA, ...squads.teamB] : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold text-white">Match Predictions</h1>
          <p className="text-sm text-[#8E98A8] mt-1">
            {match ? `${match.title} · Current score ${match.runs}/${match.wickets} (${match.overs})` : 'Loading match…'}
          </p>
        </div>
        <Link to="/leaderboard" className="text-xs font-medium text-[#22C55E] hover:underline">
          View Leaderboard
        </Link>
      </div>

      {!user && (
        <div className="rounded-xl bg-[#11151B] border border-[#242B35] p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-white">Sign in to lock in predictions</h2>
            <p className="text-xs text-[#8E98A8] mt-1">
              Every correct prediction earns points toward the overall and weekly leaderboards.
            </p>
          </div>
          <Link
            to="/login"
            className="px-4 py-2 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-xs font-semibold text-white"
          >
            Sign In
          </Link>
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs font-medium ${
            feedback.type === 'ok'
              ? 'border-[#16A34A]/50 bg-[#16A34A]/10 text-[#4ADE80]'
              : 'border-[#DC2626]/50 bg-[#DC2626]/10 text-[#F87171]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {match && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Match Winner */}
          <div className="rounded-xl bg-[#11151B] border border-[#242B35] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Match Winner</h3>
              <span className="font-mono text-xs text-[#8E98A8]">50 pts</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[match.teamA.name, match.teamB.name].map((teamName) => (
                <button
                  key={teamName}
                  type="button"
                  onClick={() => setWinnerChoice(teamName)}
                  className={`py-2.5 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    winnerChoice === teamName
                      ? 'border-[#22C55E] bg-[#16A34A]/15 text-white'
                      : 'border-[#242B35] bg-[#0D1117] text-[#C9D1D9] hover:border-[#374151]'
                  }`}
                >
                  {teamName}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={!user || submitting === 'winner' || match.status === 'completed'}
              onClick={() => void submitPrediction('winner', winnerChoice)}
              className="w-full py-2 rounded-lg bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              {submitting === 'winner' ? 'Locking…' : 'Lock Winner Prediction'}
            </button>
          </div>

          {/* 1st Innings Total Runs */}
          <div className="rounded-xl bg-[#11151B] border border-[#242B35] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">1st Innings Total Runs</h3>
              <span className="font-mono text-xs text-[#8E98A8]">75 pts</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {RUN_BUCKETS.map((bucket) => (
                <button
                  key={bucket}
                  type="button"
                  onClick={() => setRunsChoice(bucket)}
                  className={`py-2 px-3 rounded-lg border text-xs font-mono transition-colors cursor-pointer ${
                    runsChoice === bucket
                      ? 'border-[#22C55E] bg-[#16A34A]/15 text-white'
                      : 'border-[#242B35] bg-[#0D1117] text-[#C9D1D9] hover:border-[#374151]'
                  }`}
                >
                  {bucket}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={!user || submitting === 'total_runs' || match.currentInnings === 2 || match.status === 'completed'}
              onClick={() => void submitPrediction('total_runs', runsChoice)}
              className="w-full py-2 rounded-lg bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              {match.currentInnings === 2
                ? 'Locked (Innings 2 Started)'
                : submitting === 'total_runs'
                ? 'Locking…'
                : 'Lock Total Runs Prediction'}
            </button>
          </div>

          {/* Next Wicket Dismissal */}
          <div className="rounded-xl bg-[#11151B] border border-[#242B35] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Next Wicket Method</h3>
              <span className="font-mono text-xs text-[#8E98A8]">40 pts</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {DISMISSAL_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setWicketChoice(opt)}
                  className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    wicketChoice === opt
                      ? 'border-[#22C55E] bg-[#16A34A]/15 text-white'
                      : 'border-[#242B35] bg-[#0D1117] text-[#C9D1D9] hover:border-[#374151]'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={!user || submitting === 'next_wicket' || match.status === 'completed'}
              onClick={() => void submitPrediction('next_wicket', wicketChoice)}
              className="w-full py-2 rounded-lg bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              {submitting === 'next_wicket' ? 'Locking…' : 'Lock Next Wicket Prediction'}
            </button>
          </div>

          {/* Player of the Match */}
          <div className="rounded-xl bg-[#11151B] border border-[#242B35] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Player of the Match</h3>
              <span className="font-mono text-xs text-[#8E98A8]">100 pts</span>
            </div>
            <select
              value={pomChoice}
              onChange={(e) => setPomChoice(e.target.value)}
              className="w-full rounded-lg bg-[#0D1117] border border-[#242B35] px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#22C55E]"
            >
              {allPlayers.map((p) => (
                <option key={p.id} value={p.name}>
                  {p.name} ({p.role})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!user || submitting === 'player_of_match' || match.status === 'completed'}
              onClick={() => void submitPrediction('player_of_match', pomChoice)}
              className="w-full py-2 rounded-lg bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              {submitting === 'player_of_match' ? 'Locking…' : 'Lock Player Prediction'}
            </button>
          </div>
        </div>
      )}

      {/* Prediction History */}
      <section className="rounded-xl bg-[#11151B] border border-[#242B35] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#242B35] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Your Prediction History</h2>
          {user && (
            <span className="font-mono text-xs text-[#8E98A8] tabular-nums">
              {user.points} pts · {user.accuracy}% accuracy
            </span>
          )}
        </div>

        {!user ? (
          <div className="p-8 text-center text-sm text-[#8E98A8]">Sign in to track your predictions and points.</div>
        ) : loading ? (
          <div className="p-8 text-center text-sm text-[#8E98A8]">Loading prediction history…</div>
        ) : predictions.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#8E98A8]">
            You have not submitted any predictions yet. Pick an outcome above to begin.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E2530] text-xs text-[#8E98A8]">
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Pick</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right font-mono">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1B222B]">
                {predictions.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4 text-xs text-[#C9D1D9] capitalize">
                      {p.category.replace(/_/g, ' ')}
                    </td>
                    <td className="py-3 px-4 text-sm font-medium text-white">{p.choice}</td>
                    <td
                      className={`py-3 px-4 text-xs font-mono uppercase ${
                        p.status === 'correct'
                          ? 'text-[#22C55E]'
                          : p.status === 'incorrect'
                          ? 'text-[#EF4444]'
                          : 'text-[#F59E0B]'
                      }`}
                    >
                      {p.status}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-sm tabular-nums text-white">
                      {p.status === 'pending' ? '—' : `+${p.pointsAwarded}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
