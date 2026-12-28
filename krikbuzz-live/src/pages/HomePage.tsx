import { ArrowRight, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { MatchDTO } from '../../shared/types.ts';
import { BallChip } from '../components/BallChip.tsx';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import { TeamCrest } from '../components/TeamCrest.tsx';
import { useLiveMatch } from '../context/MatchContext.tsx';
import { apiRequest } from '../lib/api.ts';
import { ASSETS } from '../lib/assets.ts';

export function HomePage() {
  const { match: liveDemo, connectionState, lastSavedAt, usingCachedData, reconnectNow } = useLiveMatch();
  const [fixtures, setFixtures] = useState<MatchDTO[]>([]);
  const [loadingFixtures, setLoadingFixtures] = useState(true);
  const [heroImgError, setHeroImgError] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest<{ matches: MatchDTO[] }>('/api/matches')
      .then((res) => {
        if (active) setFixtures(res.matches);
      })
      .catch(() => {
        if (active && liveDemo) setFixtures([liveDemo]);
      })
      .finally(() => {
        if (active) setLoadingFixtures(false);
      });
    return () => {
      active = false;
    };
  }, [liveDemo?.status]);

  const activeMatch = liveDemo || fixtures.find((m) => m.id === 'demo') || fixtures[0] || null;
  const battingTeam = activeMatch
    ? activeMatch.battingTeamId === activeMatch.teamA.id
      ? activeMatch.teamA
      : activeMatch.teamB
    : null;
  const bowlingTeam = activeMatch
    ? activeMatch.bowlingTeamId === activeMatch.teamA.id
      ? activeMatch.teamA
      : activeMatch.teamB
    : null;

  return (
    <div className="space-y-8">
      {/* Broadcast Hero */}
      <section className="relative rounded-2xl overflow-hidden border border-[#242B35] bg-[#11151B]">
        <div className="absolute inset-0">
          {!heroImgError ? (
            <img
              src={ASSETS.heroStadium}
              alt="Floodlit cricket stadium during a live night match"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgError(true)}
              className="w-full h-full object-cover opacity-45"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#0F2418] via-[#11151B] to-[#090B0E]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#090B0E] via-[#090B0E]/75 to-[#090B0E]/40" />
        </div>

        <div className="relative z-10 p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#C9D1D9]">
              <StatusIndicator state={connectionState} savedAt={usingCachedData ? lastSavedAt : null} />
              <span aria-hidden="true">·</span>
              <span>{activeMatch?.series || 'Krikbuzz Premier T20'}</span>
              {activeMatch && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{activeMatch.city}</span>
                </>
              )}
            </div>

            <h1 className="font-display text-4xl sm:text-6xl font-bold text-white leading-[0.95] text-balance">
              {activeMatch ? activeMatch.title : 'Live Cricket Match Centre'}
            </h1>

            <p className="text-sm sm:text-base text-[#C9D1D9] max-w-xl leading-relaxed">
              Ball-by-ball updates driven from the server in real time, paired with match predictions, live chat, and instant AI analysis.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/live"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-sm font-semibold text-white transition-colors"
              >
                <span>Open Live Match Centre</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/predictions"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#303946] bg-[#11151B]/80 hover:bg-[#1B222B] text-sm font-medium text-[#F4F6F8] transition-colors"
              >
                Make a Prediction
              </Link>
              {(connectionState === 'OFFLINE' || connectionState === 'RECONNECTING') && (
                <button
                  type="button"
                  onClick={reconnectNow}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#303946] text-xs font-medium text-[#F59E0B] hover:bg-[#1B222B] transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Reconnect
                </button>
              )}
            </div>
          </div>

          {/* Featured Live Score Panel */}
          {activeMatch && battingTeam && bowlingTeam && (
            <div className="lg:col-span-5 rounded-xl bg-[#0D1117]/90 backdrop-blur-md border border-[#242B35] p-5 space-y-4">
              <div className="flex items-center justify-between text-xs text-[#8E98A8]">
                <span>Innings {activeMatch.currentInnings} · {activeMatch.format}</span>
                <span>{activeMatch.venue}</span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <TeamCrest team={battingTeam} size="md" />
                  <div className="min-w-0">
                    <div className="text-base font-semibold text-white truncate">{battingTeam.name}</div>
                    <div className="text-xs text-[#8E98A8]">Batting · vs {bowlingTeam.shortName}</div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-3xl font-bold tabular-nums text-white leading-none">
                    {activeMatch.runs}/{activeMatch.wickets}
                  </div>
                  <div className="font-mono text-xs tabular-nums text-[#8E98A8] mt-1">
                    {activeMatch.overs} overs
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-3 border-t border-[#1E2530] text-xs">
                <div>
                  <div className="text-[#8E98A8]">CRR</div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-white mt-0.5">
                    {activeMatch.runRate.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="text-[#8E98A8]">{activeMatch.target ? 'Target' : 'Overs Left'}</div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-white mt-0.5">
                    {activeMatch.target ?? `${Math.max(0, activeMatch.oversLimit - Math.floor(activeMatch.legalBalls / 6))}`}
                  </div>
                </div>
                <div>
                  <div className="text-[#8E98A8]">{activeMatch.requiredRunRate !== null ? 'RRR' : 'Partnership'}</div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-white mt-0.5">
                    {activeMatch.requiredRunRate !== null
                      ? activeMatch.requiredRunRate.toFixed(2)
                      : activeMatch.currentPartnership
                      ? `${activeMatch.currentPartnership.runs}(${activeMatch.currentPartnership.balls})`
                      : '0(0)'}
                  </div>
                </div>
              </div>

              {activeMatch.recentBalls.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-[#1E2530]">
                  <span className="text-[11px] text-[#8E98A8] mr-1 shrink-0">Last</span>
                  {activeMatch.recentBalls.slice(0, 6).reverse().map((b) => (
                    <BallChip key={b.eventId} label={b.shortLabel} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Match Fixtures Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-white">Matches &amp; Results</h2>
          <Link to="/matches/demo" className="text-xs font-medium text-[#22C55E] hover:text-[#4ADE80]">
            Full demo scorecard
          </Link>
        </div>

        {loadingFixtures ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3].map((k) => (
              <div key={k} className="h-44 rounded-xl bg-[#11151B] border border-[#242B35] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {fixtures.map((m) => {
              const display = m.id === liveDemo?.id ? liveDemo : m;
              const isLive = display.status === 'live';
              const linkTo = isLive ? `/live/${display.id}` : `/matches/${display.id}`;
              return (
                <Link
                  key={display.id}
                  to={linkTo}
                  className="group rounded-xl bg-[#11151B] border border-[#242B35] hover:border-[#374151] p-5 flex flex-col justify-between gap-4 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#8E98A8] truncate">{display.series}</span>
                      <span
                        className={`font-mono font-semibold uppercase tracking-wider shrink-0 ${
                          isLive
                            ? 'text-[#22C55E]'
                            : display.status === 'completed'
                            ? 'text-[#94A3B8]'
                            : 'text-[#F59E0B]'
                        }`}
                      >
                        {display.status}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <TeamCrest team={display.teamA} size="sm" />
                          <span className="text-sm font-medium text-white truncate">{display.teamA.name}</span>
                        </div>
                        {display.battingTeamId === display.teamA.id && display.status !== 'upcoming' && (
                          <span className="font-mono text-sm font-semibold tabular-nums text-white shrink-0">
                            {display.runs}/{display.wickets} ({display.overs})
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <TeamCrest team={display.teamB} size="sm" />
                          <span className="text-sm font-medium text-white truncate">{display.teamB.name}</span>
                        </div>
                        {display.battingTeamId === display.teamB.id && display.status !== 'upcoming' && (
                          <span className="font-mono text-sm font-semibold tabular-nums text-white shrink-0">
                            {display.runs}/{display.wickets} ({display.overs})
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#1E2530] flex items-center justify-between gap-2 text-xs text-[#8E98A8]">
                    <span className="truncate">
                      {display.resultText || display.venue}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#8E98A8] group-hover:text-white shrink-0 transition-colors" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Secondary editorial split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch rounded-2xl bg-[#11151B] border border-[#242B35] overflow-hidden">
        <div className="lg:col-span-5 relative min-h-[220px]">
          <img
            src={ASSETS.pitchBall}
            alt="Red leather cricket ball resting on the popping crease"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-transparent to-[#11151B]/80 hidden lg:block" />
        </div>
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-5">
          <div>
            <h2 className="font-display text-3xl font-bold text-white text-balance">
              Match Intelligence, Predictions &amp; Fan Discussion
            </h2>
            <p className="mt-2 text-sm text-[#94A3B8] leading-relaxed max-w-2xl">
              Follow real-time match momentum with over-by-over charts, lock in predictions before key cutoffs, climb the overall and weekly leaderboards, and ask the AI Cricket Assistant grounded questions about the live scorecard.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#1E2530]">
            <Link to="/leaderboard" className="group">
              <div className="text-sm font-semibold text-white group-hover:text-[#22C55E] transition-colors">
                Leaderboard
              </div>
              <p className="text-xs text-[#8E98A8] mt-1">Track real prediction points and accuracy rankings.</p>
            </Link>
            <Link to="/chat" className="group">
              <div className="text-sm font-semibold text-white group-hover:text-[#22C55E] transition-colors">
                Live Chat
              </div>
              <p className="text-xs text-[#8E98A8] mt-1">Join match-specific real-time supporter threads.</p>
            </Link>
            <Link to="/assistant" className="group">
              <div className="text-sm font-semibold text-white group-hover:text-[#22C55E] transition-colors">
                AI Assistant
              </div>
              <p className="text-xs text-[#8E98A8] mt-1">Ask about scores, batters, last over, or rules.</p>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
