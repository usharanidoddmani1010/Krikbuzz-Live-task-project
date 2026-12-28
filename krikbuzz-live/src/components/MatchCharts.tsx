import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { InningsSummaryDTO, MatchDTO } from '../../shared/types.ts';

interface MatchChartsProps {
  innings: InningsSummaryDTO[];
  match: MatchDTO;
}

export function MatchCharts({ innings, match }: MatchChartsProps) {
  const inn1 = innings.find((i) => i.inningsNumber === 1);
  const inn2 = innings.find((i) => i.inningsNumber === 2);

  const maxOvers = Math.max(inn1?.overSummaries.length ?? 0, inn2?.overSummaries.length ?? 0);
  const wormData = Array.from({ length: maxOvers }, (_, idx) => {
    const ov = idx + 1;
    const o1 = inn1?.overSummaries.find((o) => o.overNumber === ov);
    const o2 = inn2?.overSummaries.find((o) => o.overNumber === ov);
    return {
      over: `Ov ${ov}`,
      inn1Runs: o1 ? o1.totalScoreAtEnd : undefined,
      inn2Runs: o2 ? o2.totalScoreAtEnd : undefined,
      runsInOver: (inn2 ? o2 : o1)?.runs ?? 0,
    };
  });

  if (maxOvers === 0) {
    return (
      <div className="rounded-xl bg-[#11151B] border border-[#242B35] p-6 text-center text-sm text-[#8E98A8]">
        Over-by-over run charts will appear once deliveries are recorded.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="rounded-xl bg-[#11151B] border border-[#242B35] p-4">
        <h3 className="text-sm font-semibold text-[#F4F6F8] mb-1">Runs Per Over</h3>
        <p className="text-xs text-[#8E98A8] mb-4">
          {inn2 ? `Innings 2 (${match.battingTeamId === match.teamA.id ? match.teamA.shortName : match.teamB.shortName})` : `Innings 1 (${match.teamA.shortName})`} momentum
        </p>
        <div className="h-[230px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={wormData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1E2530" vertical={false} />
              <XAxis dataKey="over" stroke="#8E98A8" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="#8E98A8" fontSize={11} tickLine={false} axisLine={false} width={28} />
              <Tooltip
                contentStyle={{ backgroundColor: '#11151B', border: '1px solid #242B35', borderRadius: '8px', fontSize: '12px' }}
                labelStyle={{ color: '#F4F6F8' }}
              />
              <Bar dataKey="runsInOver" name="Runs" fill="#16A34A" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-xl bg-[#11151B] border border-[#242B35] p-4">
        <h3 className="text-sm font-semibold text-[#F4F6F8] mb-1">Cumulative Score Progression</h3>
        <p className="text-xs text-[#8E98A8] mb-4">Innings comparison across completed overs</p>
        <div className="h-[230px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={wormData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1E2530" vertical={false} />
              <XAxis dataKey="over" stroke="#8E98A8" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="#8E98A8" fontSize={11} tickLine={false} axisLine={false} width={34} />
              <Tooltip
                contentStyle={{ backgroundColor: '#11151B', border: '1px solid #242B35', borderRadius: '8px', fontSize: '12px' }}
                labelStyle={{ color: '#F4F6F8' }}
              />
              {inn1 && (
                <Line
                  type="monotone"
                  dataKey="inn1Runs"
                  name={`${match.teamA.shortName} (Inn 1)`}
                  stroke="#3B82F6"
                  strokeWidth={2}
                  dot={{ r: 2.5 }}
                />
              )}
              {inn2 && (
                <Line
                  type="monotone"
                  dataKey="inn2Runs"
                  name={`${match.teamB.shortName} (Inn 2)`}
                  stroke="#22C55E"
                  strokeWidth={2}
                  dot={{ r: 2.5 }}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
