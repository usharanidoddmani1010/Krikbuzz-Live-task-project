import type { InningsSummaryDTO, MatchDTO } from '../../shared/types.ts';

interface ScorecardTableProps {
  innings: InningsSummaryDTO;
  match: MatchDTO;
}

export function ScorecardTable({ innings, match }: ScorecardTableProps) {
  const battingTeam = innings.battingTeamId === match.teamA.id ? match.teamA : match.teamB;
  const bowlingTeam = innings.bowlingTeamId === match.teamA.id ? match.teamA : match.teamB;

  return (
    <div className="space-y-6">
      {/* Batting table */}
      <div className="rounded-xl bg-[#11151B] border border-[#242B35] overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#242B35]">
          <div>
            <h3 className="text-sm font-semibold text-[#F4F6F8]">
              {battingTeam.name} Batting
            </h3>
            <p className="text-xs text-[#8E98A8]">
              Innings {innings.inningsNumber} · Run rate{' '}
              <span className="font-mono tabular-nums text-[#C9D1D9]">{innings.runRate.toFixed(2)}</span>
            </p>
          </div>
          <div className="font-mono text-base font-semibold tabular-nums text-white">
            {innings.runs}/{innings.wickets}{' '}
            <span className="text-xs text-[#8E98A8] font-normal">({innings.overs})</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E2530] text-[12px] text-[#8E98A8] font-medium">
                <th className="py-2.5 px-4">Batter</th>
                <th className="py-2.5 px-3 text-right font-mono">R</th>
                <th className="py-2.5 px-3 text-right font-mono">B</th>
                <th className="py-2.5 px-3 text-right font-mono hidden sm:table-cell">4s</th>
                <th className="py-2.5 px-3 text-right font-mono hidden sm:table-cell">6s</th>
                <th className="py-2.5 px-4 text-right font-mono">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1B222B]">
              {innings.batters.map((b) => (
                <tr key={b.playerId} className="hover:bg-[#161B22]/60 transition-colors">
                  <td className="py-2.5 px-4">
                    <div className="flex flex-col">
                      <span className={`text-sm font-medium ${b.isActive ? 'text-white' : 'text-[#C9D1D9]'}`}>
                        {b.name}
                        {b.isOnStrike && b.isActive ? <span className="text-[#22C55E] ml-1">*</span> : null}
                      </span>
                      <span className="text-xs text-[#8E98A8] truncate max-w-[210px]">{b.dismissal}</span>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-sm font-semibold tabular-nums text-white">
                    {b.runs}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-sm tabular-nums text-[#8E98A8]">
                    {b.balls}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-sm tabular-nums text-[#8E98A8] hidden sm:table-cell">
                    {b.fours}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-sm tabular-nums text-[#8E98A8] hidden sm:table-cell">
                    {b.sixes}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono text-sm tabular-nums text-[#C9D1D9]">
                    {b.strikeRate.toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-[#242B35] text-xs text-[#8E98A8]">
          <span>
            Extras: <strong className="font-mono text-[#F4F6F8] tabular-nums">{innings.extras.total}</strong> (w{' '}
            {innings.extras.wides}, nb {innings.extras.noBalls}, b {innings.extras.byes}, lb {innings.extras.legByes})
          </span>
          <span className="font-mono tabular-nums">
            Total: <strong className="text-white">{innings.runs}/{innings.wickets}</strong> ({innings.overs} ov)
          </span>
        </div>
      </div>

      {/* Bowling table */}
      <div className="rounded-xl bg-[#11151B] border border-[#242B35] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#242B35]">
          <h3 className="text-sm font-semibold text-[#F4F6F8]">{bowlingTeam.name} Bowling</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E2530] text-[12px] text-[#8E98A8] font-medium">
                <th className="py-2.5 px-4">Bowler</th>
                <th className="py-2.5 px-3 text-right font-mono">O</th>
                <th className="py-2.5 px-3 text-right font-mono hidden sm:table-cell">M</th>
                <th className="py-2.5 px-3 text-right font-mono">R</th>
                <th className="py-2.5 px-3 text-right font-mono">W</th>
                <th className="py-2.5 px-4 text-right font-mono">Econ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1B222B]">
              {innings.bowlers.map((bw) => (
                <tr key={bw.playerId} className="hover:bg-[#161B22]/60 transition-colors">
                  <td className="py-2.5 px-4 text-sm font-medium text-[#C9D1D9]">
                    <span className={bw.isActive ? 'text-white' : ''}>
                      {bw.name}
                      {bw.isActive ? <span className="text-[#22C55E] ml-1">*</span> : null}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-sm tabular-nums text-[#C9D1D9]">{bw.overs}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-sm tabular-nums text-[#8E98A8] hidden sm:table-cell">{bw.maidens}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-sm tabular-nums text-[#C9D1D9]">{bw.runsConceded}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-sm font-semibold tabular-nums text-white">{bw.wickets}</td>
                  <td className="py-2.5 px-4 text-right font-mono text-sm tabular-nums text-[#8E98A8]">{bw.economy.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Partnerships & Fall of Wickets */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl bg-[#11151B] border border-[#242B35] p-4">
          <h4 className="text-sm font-semibold text-[#F4F6F8] mb-3">Partnerships</h4>
          {innings.partnerships.length === 0 ? (
            <p className="text-xs text-[#8E98A8]">No partnerships recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#1B222B]">
              {innings.partnerships.map((p) => (
                <div key={p.wicketNumber} className="flex items-center justify-between py-2 text-xs">
                  <span className="text-[#C9D1D9] truncate pr-2">
                    <span className="text-[#8E98A8] mr-1.5 font-mono">{p.wicketNumber}.</span>
                    {p.batter1Name} &amp; {p.batter2Name}
                  </span>
                  <span className="font-mono tabular-nums text-white shrink-0">
                    {p.runs} <span className="text-[#8E98A8]">({p.balls}b)</span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-[#11151B] border border-[#242B35] p-4">
          <h4 className="text-sm font-semibold text-[#F4F6F8] mb-3">Fall of Wickets</h4>
          {innings.fallOfWickets.length === 0 ? (
            <p className="text-xs text-[#8E98A8]">No wickets have fallen yet in this innings.</p>
          ) : (
            <div className="divide-y divide-[#1B222B]">
              {innings.fallOfWickets.map((f) => (
                <div key={f.wicketNumber} className="flex items-center justify-between py-2 text-xs">
                  <span className="text-[#C9D1D9] truncate pr-2">
                    <span className="text-[#EF4444] font-mono mr-1.5">{f.runs}-{f.wicketNumber}</span>
                    {f.batterName}
                  </span>
                  <span className="font-mono tabular-nums text-[#8E98A8] shrink-0">
                    {f.overs} ov
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
