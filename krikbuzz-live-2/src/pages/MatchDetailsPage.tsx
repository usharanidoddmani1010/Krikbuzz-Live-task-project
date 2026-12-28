import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { InningsSummaryDTO, MatchDTO, PlayerDefinition } from '../../shared/types.ts';
import { MatchCharts } from '../components/MatchCharts.tsx';
import { ScorecardTable } from '../components/ScorecardTable.tsx';
import { TeamCrest } from '../components/TeamCrest.tsx';
import { apiRequest } from '../lib/api.ts';

export function MatchDetailsPage() {
  const { id = 'demo' } = useParams();
  const [match, setMatch] = useState<MatchDTO | null>(null);
  const [innings, setInnings] = useState<InningsSummaryDTO[]>([]);
  const [squads, setSquads] = useState<{ teamA: PlayerDefinition[]; teamB: PlayerDefinition[] } | null>(null);
  const [selectedInnings, setSelectedInnings] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiRequest<{
      match: MatchDTO;
      innings: InningsSummaryDTO[];
      squads: { teamA: PlayerDefinition[]; teamB: PlayerDefinition[] };
    }>(`/api/matches/${encodeURIComponent(id)}/scorecard`)
      .then((res) => {
        if (!active) return;
        setMatch(res.match);
        setInnings(res.innings);
        setSquads(res.squads);
        if (res.innings.length > 0) setSelectedInnings(res.innings[res.innings.length - 1].inningsNumber);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Match not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return <div className="h-64 rounded-2xl bg-[#11151B] border border-[#242B35] animate-pulse" />;
  }

  if (error || !match) {
    return (
      <div className="rounded-xl bg-[#11151B] border border-[#242B35] p-8 text-center space-y-3">
        <p className="text-sm text-[#EF4444]">{error || 'Match not found.'}</p>
        <Link to="/" className="text-xs text-[#22C55E] hover:underline">
          Back to Home
        </Link>
      </div>
    );
  }

  const activeInn = innings.find((i) => i.inningsNumber === selectedInnings) || innings[0];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-[#8E98A8] hover:text-white">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to matches
        </Link>
        {match.status === 'live' && (
          <Link
            to={`/live/${match.id}`}
            className="px-3.5 py-1.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-xs font-semibold text-white"
          >
            Watch Live Stream
          </Link>
        )}
      </div>

      <section className="rounded-2xl bg-[#11151B] border border-[#242B35] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8E98A8]">
          <span>{match.series}</span>
          <span className="font-mono uppercase">{match.status}</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <TeamCrest team={match.teamA} size="md" />
            <span className="font-display text-3xl font-bold text-white">{match.teamA.name}</span>
          </div>
          <span className="text-xs text-[#8E98A8] font-mono">VS</span>
          <div className="flex items-center gap-3">
            <span className="font-display text-3xl font-bold text-white">{match.teamB.name}</span>
            <TeamCrest team={match.teamB} size="md" />
          </div>
        </div>

        <div className="pt-3 border-t border-[#1E2530] flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#C9D1D9]">
          <span>Venue: {match.venue}, {match.city}</span>
          <span>Format: {match.format} ({match.oversLimit} ov)</span>
          <span>
            Toss: {match.tossWinnerId === match.teamA.id ? match.teamA.name : match.teamB.name} chose to {match.tossDecision}
          </span>
          {match.resultText && <span className="text-[#22C55E] font-medium">{match.resultText}</span>}
          {match.playerOfTheMatch && <span>Player of the Match: {match.playerOfTheMatch}</span>}
        </div>
      </section>

      {innings.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            {innings.map((inn) => (
              <button
                key={inn.inningsNumber}
                type="button"
                onClick={() => setSelectedInnings(inn.inningsNumber)}
                className={`px-4 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                  selectedInnings === inn.inningsNumber
                    ? 'border-[#22C55E] bg-[#16A34A]/15 text-white'
                    : 'border-[#242B35] bg-[#11151B] text-[#8E98A8] hover:text-white'
                }`}
              >
                Innings {inn.inningsNumber} · {inn.runs}/{inn.wickets} ({inn.overs})
              </button>
            ))}
          </div>
          {activeInn && <ScorecardTable innings={activeInn} match={match} />}
          <MatchCharts innings={innings} match={match} />
        </div>
      )}

      {squads && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { team: match.teamA, players: squads.teamA },
            { team: match.teamB, players: squads.teamB },
          ].map(({ team, players }) => (
            <div key={team.id} className="rounded-xl bg-[#11151B] border border-[#242B35] p-5">
              <h3 className="text-sm font-semibold text-white mb-3">{team.name} Squad</h3>
              <div className="divide-y divide-[#1B222B]">
                {players.map((p) => (
                  <div key={p.id} className="py-2 flex items-center justify-between text-xs">
                    <span className="text-[#E2E8F0] font-medium">{p.name}</span>
                    <span className="text-[#8E98A8]">{p.role}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
