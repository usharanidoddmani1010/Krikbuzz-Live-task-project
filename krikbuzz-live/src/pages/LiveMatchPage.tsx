import { ArrowRight, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BallChip } from '../components/BallChip.tsx';
import { CommentaryFeed } from '../components/CommentaryFeed.tsx';
import { MatchCharts } from '../components/MatchCharts.tsx';
import { ScorecardTable } from '../components/ScorecardTable.tsx';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import { TeamCrest } from '../components/TeamCrest.tsx';
import { useLiveMatch } from '../context/MatchContext.tsx';

export function LiveMatchPage() {
  const { id } = useParams();
  const {
    matchId,
    setMatchId,
    match,
    innings,
    balls,
    commentary,
    connectionState,
    lastSavedAt,
    usingCachedData,
    loading,
    error,
    reconnectNow,
  } = useLiveMatch();
  const [activeTab, setActiveTab] = useState<'commentary' | 'scorecard' | 'charts'>('commentary');
  const [selectedInnings, setSelectedInnings] = useState<number>(1);

  useEffect(() => {
    const desired = id || 'demo';
    if (matchId !== desired) {
      setMatchId(desired);
    }
  }, [id, matchId, setMatchId]);

  useEffect(() => {
    if (match?.currentInnings) {
      setSelectedInnings(match.currentInnings);
    }
  }, [match?.currentInnings]);

  if (loading && !match) {
    return (
      <div className="space-y-4">
        <div className="h-44 rounded-2xl bg-[#11151B] border border-[#242B35] animate-pulse" />
        <div className="h-64 rounded-xl bg-[#11151B] border border-[#242B35] animate-pulse" />
      </div>
    );
  }

  if (!match) {
    return (
      <div className="rounded-xl bg-[#11151B] border border-[#242B35] p-8 text-center space-y-4">
        <h2 className="text-xl font-semibold text-white">Match Unavailable</h2>
        <p className="text-sm text-[#8E98A8]">{error || 'Could not load this match right now.'}</p>
        <button
          type="button"
          onClick={reconnectNow}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#16A34A] text-white text-sm font-medium cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" /> Retry Connection
        </button>
      </div>
    );
  }

  const battingTeam = match.battingTeamId === match.teamA.id ? match.teamA : match.teamB;
  const bowlingTeam = match.bowlingTeamId === match.teamA.id ? match.teamA : match.teamB;
  const currentInn = innings.find((i) => i.inningsNumber === match.currentInnings) || innings[innings.length - 1];
  const activeBatters = currentInn?.batters.filter((b) => b.isActive) || [];
  const activeBowler = currentInn?.bowlers.find((b) => b.isActive);
  const viewInnings = innings.find((i) => i.inningsNumber === selectedInnings) || currentInn;
  const inn1 = innings.find((i) => i.inningsNumber === 1);

  return (
    <div className="space-y-6">
      {/* Main Broadcast Scoreboard */}
      <section className="rounded-2xl bg-[#11151B] border border-[#242B35] overflow-hidden">
        <div className="px-5 py-3 border-b border-[#1E2530] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#8E98A8]">
            <StatusIndicator state={connectionState} savedAt={usingCachedData ? lastSavedAt : null} />
            <span aria-hidden="true">·</span>
            <span>{match.series}</span>
            <span aria-hidden="true">·</span>
            <span className="hidden sm:inline">{match.venue}</span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            {(connectionState === 'OFFLINE' || connectionState === 'RECONNECTING') && (
              <button
                type="button"
                onClick={reconnectNow}
                className="inline-flex items-center gap-1 text-[#F59E0B] hover:underline cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" /> Reconnect
              </button>
            )}
            <Link to={`/matches/${match.id}`} className="inline-flex items-center gap-1 text-[#C9D1D9] hover:text-white">
              Match Details <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <TeamCrest team={battingTeam} size="lg" />
              <div>
                <div className="text-xs text-[#8E98A8] mb-1">
                  Innings {match.currentInnings} · {battingTeam.name} vs {bowlingTeam.shortName}
                </div>
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-4xl sm:text-5xl font-bold tabular-nums text-white leading-none">
                    {match.runs}/{match.wickets}
                  </span>
                  <span className="font-mono text-lg tabular-nums text-[#8E98A8]">
                    ({match.overs})
                  </span>
                </div>
                {match.resultText ? (
                  <p className="mt-1.5 text-sm font-medium text-[#22C55E]">{match.resultText}</p>
                ) : inn1 && match.currentInnings === 2 ? (
                  <p className="mt-1.5 text-xs text-[#C9D1D9] font-mono tabular-nums">
                    {bowlingTeam.shortName} {inn1.runs}/{inn1.wickets} ({inn1.overs}) · Need{' '}
                    {Math.max(0, (match.target ?? 0) - match.runs)} off{' '}
                    {Math.max(0, match.oversLimit * 6 - match.legalBalls)} balls
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs text-[#8E98A8]">
                    Toss: {match.tossWinnerId === match.teamA.id ? match.teamA.name : match.teamB.name} chose to{' '}
                    {match.tossDecision}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-4 sm:gap-6 border-t md:border-t-0 pt-4 md:pt-0 border-[#1E2530]">
              <div>
                <div className="text-xs text-[#8E98A8]">CRR</div>
                <div className="font-mono text-xl font-semibold tabular-nums text-white mt-0.5">
                  {match.runRate.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#8E98A8]">RRR</div>
                <div className="font-mono text-xl font-semibold tabular-nums text-white mt-0.5">
                  {match.requiredRunRate !== null ? match.requiredRunRate.toFixed(2) : '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#8E98A8]">Extras</div>
                <div className="font-mono text-xl font-semibold tabular-nums text-white mt-0.5">
                  {currentInn?.extras.total ?? 0}
                </div>
              </div>
              <div className="hidden sm:block">
                <div className="text-xs text-[#8E98A8]">P&apos;ship</div>
                <div className="font-mono text-xl font-semibold tabular-nums text-white mt-0.5">
                  {match.currentPartnership ? `${match.currentPartnership.runs}` : '0'}
                  <span className="text-xs text-[#8E98A8] font-normal ml-0.5">
                    ({match.currentPartnership?.balls ?? 0})
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* At the crease & active bowler strip */}
          {currentInn && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-4 border-t border-[#1E2530]">
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {activeBatters.map((b) => (
                  <div
                    key={b.playerId}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-[#0D1117] border border-[#1E2530]"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="text-sm font-medium text-white truncate">
                        {b.name}
                        {b.isOnStrike && <span className="text-[#22C55E] ml-1">*</span>}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[#8E98A8]">
                        {b.fours}x4 · {b.sixes}x6 · SR {b.strikeRate.toFixed(1)}
                      </div>
                    </div>
                    <div className="font-mono text-lg font-bold tabular-nums text-white shrink-0">
                      {b.runs}
                      <span className="text-xs font-normal text-[#8E98A8] ml-0.5">({b.balls})</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="lg:col-span-5">
                {activeBowler && (
                  <div className="flex items-center justify-between h-full px-3.5 py-2.5 rounded-lg bg-[#0D1117] border border-[#1E2530]">
                    <div className="min-w-0 pr-2">
                      <div className="text-xs text-[#8E98A8]">Bowling</div>
                      <div className="text-sm font-medium text-white truncate">{activeBowler.name}</div>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <div className="text-base font-bold text-white">
                        {activeBowler.wickets}-{activeBowler.runsConceded}{' '}
                        <span className="text-xs font-normal text-[#8E98A8]">({activeBowler.overs})</span>
                      </div>
                      <div className="text-[11px] text-[#8E98A8]">Econ {activeBowler.economy.toFixed(2)}</div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Recent Balls Timeline */}
          <div className="flex items-center gap-2 overflow-x-auto pt-3 border-t border-[#1E2530]">
            <span className="text-xs text-[#8E98A8] shrink-0 mr-1">Recent</span>
            {balls.length === 0 ? (
              <span className="text-xs text-[#8E98A8]">Waiting for next delivery from server…</span>
            ) : (
              balls
                .slice(0, 12)
                .reverse()
                .map((b) => <BallChip key={b.eventId} label={b.shortLabel} />)
            )}
          </div>
        </div>
      </section>

      {/* Interactive View Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#11151B] border border-[#242B35]">
          {(['commentary', 'scorecard', 'charts'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-1.5 rounded-md text-xs font-semibold capitalize transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === tab ? 'bg-[#1F2937] text-white' : 'text-[#8E98A8] hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/predictions"
            className="px-3.5 py-1.5 rounded-lg border border-[#242B35] bg-[#11151B] hover:bg-[#161B22] text-xs font-medium text-[#C9D1D9] transition-colors whitespace-nowrap"
          >
            Predict Now
          </Link>
          <Link
            to="/chat"
            className="px-3.5 py-1.5 rounded-lg border border-[#242B35] bg-[#11151B] hover:bg-[#161B22] text-xs font-medium text-[#C9D1D9] transition-colors whitespace-nowrap"
          >
            Join Chat
          </Link>
        </div>
      </div>

      {/* Main Content */}
      {activeTab === 'commentary' && <CommentaryFeed entries={commentary} />}

      {activeTab === 'scorecard' && (
        <div className="space-y-4">
          {innings.length > 1 && (
            <div className="flex items-center gap-2">
              {innings.map((inn) => (
                <button
                  key={inn.inningsNumber}
                  type="button"
                  onClick={() => setSelectedInnings(inn.inningsNumber)}
                  className={`px-3.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    selectedInnings === inn.inningsNumber
                      ? 'border-[#22C55E] bg-[#16A34A]/15 text-white'
                      : 'border-[#242B35] bg-[#11151B] text-[#8E98A8] hover:text-white'
                  }`}
                >
                  Innings {inn.inningsNumber} ({inn.runs}/{inn.wickets})
                </button>
              ))}
            </div>
          )}
          {viewInnings ? (
            <ScorecardTable innings={viewInnings} match={match} />
          ) : (
            <div className="rounded-xl bg-[#11151B] border border-[#242B35] p-8 text-center text-sm text-[#8E98A8]">
              Scorecard details will populate once play begins.
            </div>
          )}
        </div>
      )}

      {activeTab === 'charts' && <MatchCharts innings={innings} match={match} />}
    </div>
  );
}
