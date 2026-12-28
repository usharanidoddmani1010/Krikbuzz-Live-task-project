import type { InningsSummaryDTO, MatchDTO, PlayerDefinition, TeamInfo } from '../../shared/types.ts';

export const TEAM_STRIKERS: TeamInfo = {
  id: 'ms',
  name: 'Mumbai Strikers',
  shortName: 'MS',
  color: '#2563EB',
  logoUrl: '/src/assets/images/team_crest_royal_1798456522519.jpg',
};

export const TEAM_TITANS: TeamInfo = {
  id: 'bt',
  name: 'Bengaluru Titans',
  shortName: 'BT',
  color: '#DC2626',
  logoUrl: '/src/assets/images/team_crest_titans_1798456522518.jpg',
};

export const TEAM_KINGS: TeamInfo = {
  id: 'ck',
  name: 'Chennai Kings',
  shortName: 'CK',
  color: '#D97706',
  logoUrl: '',
};

export const TEAM_LIONS: TeamInfo = {
  id: 'dl',
  name: 'Delhi Lions',
  shortName: 'DL',
  color: '#0EA5E9',
  logoUrl: '',
};

export const STRIKERS_SQUAD: PlayerDefinition[] = [
  { id: 'ms-1', name: 'Rohan Sharma', role: 'Batter', teamId: 'ms', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { id: 'ms-2', name: 'Ishan Verma', role: 'Wicketkeeper', teamId: 'ms', battingStyle: 'Left-hand bat', bowlingStyle: 'None' },
  { id: 'ms-3', name: 'Surya Nair', role: 'Batter', teamId: 'ms', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium' },
  { id: 'ms-4', name: 'Tilak Rao', role: 'Batter', teamId: 'ms', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { id: 'ms-5', name: 'Hardik Patel', role: 'All-rounder', teamId: 'ms', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },
  { id: 'ms-6', name: 'Tim David', role: 'Batter', teamId: 'ms', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { id: 'ms-7', name: 'Kunal Deshmukh', role: 'All-rounder', teamId: 'ms', battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox' },
  { id: 'ms-8', name: 'Jasprit Kulkarni', role: 'Bowler', teamId: 'ms', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },
  { id: 'ms-9', name: 'Trent Mercer', role: 'Bowler', teamId: 'ms', battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm fast-medium' },
  { id: 'ms-10', name: 'Piyush Joshi', role: 'Bowler', teamId: 'ms', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm legbreak' },
  { id: 'ms-11', name: 'Akash Menon', role: 'Bowler', teamId: 'ms', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },
];

export const TITANS_SQUAD: PlayerDefinition[] = [
  { id: 'bt-1', name: 'Virat Bedi', role: 'Batter', teamId: 'bt', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium' },
  { id: 'bt-2', name: 'Faf Carter', role: 'Batter', teamId: 'bt', battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak' },
  { id: 'bt-3', name: 'Rajat Iyer', role: 'Batter', teamId: 'bt', battingStyle: 'Right-hand bat', bowlingStyle: 'Offbreak' },
  { id: 'bt-4', name: 'Glenn Hayes', role: 'All-rounder', teamId: 'bt', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { id: 'bt-5', name: 'Dinesh Kapoor', role: 'Wicketkeeper', teamId: 'bt', battingStyle: 'Right-hand bat', bowlingStyle: 'None' },
  { id: 'bt-6', name: 'Cameron Reed', role: 'All-rounder', teamId: 'bt', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },
  { id: 'bt-7', name: 'Shahbaz Ali', role: 'All-rounder', teamId: 'bt', battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox' },
  { id: 'bt-8', name: 'Mohammed Zaid', role: 'Bowler', teamId: 'bt', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },
  { id: 'bt-9', name: 'Yash Thakur', role: 'Bowler', teamId: 'bt', battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm fast-medium' },
  { id: 'bt-10', name: 'Lockie Grant', role: 'Bowler', teamId: 'bt', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },
  { id: 'bt-11', name: 'Karn Tiwari', role: 'Bowler', teamId: 'bt', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm legbreak' },
];

export const KINGS_SQUAD: PlayerDefinition[] = [
  { id: 'ck-1', name: 'Ruturaj Sen', role: 'Batter', teamId: 'ck', battingStyle: 'Right-hand bat', bowlingStyle: 'Offbreak' },
  { id: 'ck-2', name: 'Devon Brooks', role: 'Batter', teamId: 'ck', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm medium' },
  { id: 'ck-3', name: 'Shivam Bose', role: 'All-rounder', teamId: 'ck', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm medium' },
  { id: 'ck-4', name: 'Ravindra Jade', role: 'All-rounder', teamId: 'ck', battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox' },
  { id: 'ck-5', name: 'Mahendra Das', role: 'Wicketkeeper', teamId: 'ck', battingStyle: 'Right-hand bat', bowlingStyle: 'None' },
  { id: 'ck-6', name: 'Deepak Chahal', role: 'Bowler', teamId: 'ck', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium' },
];

export const LIONS_SQUAD: PlayerDefinition[] = [
  { id: 'dl-1', name: 'David Warner', role: 'Batter', teamId: 'dl', battingStyle: 'Left-hand bat', bowlingStyle: 'Legbreak' },
  { id: 'dl-2', name: 'Rishabh Malhotra', role: 'Wicketkeeper', teamId: 'dl', battingStyle: 'Left-hand bat', bowlingStyle: 'None' },
  { id: 'dl-3', name: 'Axar Gill', role: 'All-rounder', teamId: 'dl', battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox' },
  { id: 'dl-4', name: 'Kuldeep Bhat', role: 'Bowler', teamId: 'dl', battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm wrist spin' },
  { id: 'dl-5', name: 'Anrich Blake', role: 'Bowler', teamId: 'dl', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },
  { id: 'dl-6', name: 'Prithvi Raina', role: 'Batter', teamId: 'dl', battingStyle: 'Right-hand bat', bowlingStyle: 'Offbreak' },
];

export interface SeedMatchBundle {
  match: MatchDTO;
  squads: { teamA: PlayerDefinition[]; teamB: PlayerDefinition[] };
  innings: InningsSummaryDTO[];
}

export function createInitialDemoInnings(battingTeamId: string, bowlingTeamId: string, bowlingSquad: PlayerDefinition[], battingSquad: PlayerDefinition[], inningsNumber: 1 | 2, target?: number): InningsSummaryDTO {
  const opener1 = battingSquad[0];
  const opener2 = battingSquad[1];
  const bowlerOptions = bowlingSquad.filter((p) => p.role === 'Bowler' || p.role === 'All-rounder');
  const firstBowler = bowlerOptions[0] || bowlingSquad[bowlingSquad.length - 1];

  return {
    inningsNumber,
    battingTeamId,
    bowlingTeamId,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    overs: '0.0',
    runRate: 0,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 },
    batters: [
      {
        playerId: opener1.id,
        name: opener1.name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        isOut: false,
        dismissal: 'not out',
        isOnStrike: true,
        isActive: true,
        battingOrder: 1,
      },
      {
        playerId: opener2.id,
        name: opener2.name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        isOut: false,
        dismissal: 'not out',
        isOnStrike: false,
        isActive: true,
        battingOrder: 2,
      },
    ],
    bowlers: [
      {
        playerId: firstBowler.id,
        name: firstBowler.name,
        overs: '0.0',
        legalBalls: 0,
        maidens: 0,
        runsConceded: 0,
        wickets: 0,
        economy: 0,
        wides: 0,
        noBalls: 0,
        isActive: true,
      },
    ],
    fallOfWickets: [],
    partnerships: [
      {
        wicketNumber: 1,
        batter1Id: opener1.id,
        batter1Name: opener1.name,
        batter2Id: opener2.id,
        batter2Name: opener2.name,
        runs: 0,
        balls: 0,
      },
    ],
    overSummaries: [],
    target,
    isCompleted: false,
  };
}

export function buildSeedMatches(): SeedMatchBundle[] {
  const now = Date.now();
  const demoInnings1 = createInitialDemoInnings(TEAM_STRIKERS.id, TEAM_TITANS.id, TITANS_SQUAD, STRIKERS_SQUAD, 1);

  const demoMatch: SeedMatchBundle = {
    match: {
      id: 'demo',
      title: 'Mumbai Strikers vs Bengaluru Titans',
      series: 'Krikbuzz Premier T20 — Match 14',
      format: 'T20',
      oversLimit: 20,
      venue: 'Wankhede International Stadium',
      city: 'Mumbai',
      status: 'live',
      scheduledAt: new Date(now - 10 * 60 * 1000).toISOString(),
      updatedAt: new Date(now).toISOString(),
      teamA: TEAM_STRIKERS,
      teamB: TEAM_TITANS,
      tossWinnerId: TEAM_STRIKERS.id,
      tossDecision: 'bat',
      currentInnings: 1,
      battingTeamId: TEAM_STRIKERS.id,
      bowlingTeamId: TEAM_TITANS.id,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      overs: '0.0',
      runRate: 0,
      requiredRunRate: null,
      target: null,
      resultText: null,
      playerOfTheMatch: null,
      currentPartnership: {
        runs: 0,
        balls: 0,
        batter1Name: STRIKERS_SQUAD[0].name,
        batter2Name: STRIKERS_SQUAD[1].name,
      },
      recentBalls: [],
      lastEventSeq: 0,
      lastEventTimestamp: now,
      simulatorActive: true,
    },
    squads: {
      teamA: STRIKERS_SQUAD,
      teamB: TITANS_SQUAD,
    },
    innings: [demoInnings1],
  };

  const upcomingMatch: SeedMatchBundle = {
    match: {
      id: 'ck-vs-dl-t20',
      title: 'Chennai Kings vs Delhi Lions',
      series: 'Krikbuzz Premier T20 — Match 15',
      format: 'T20',
      oversLimit: 20,
      venue: 'MA Chidambaram Stadium',
      city: 'Chennai',
      status: 'upcoming',
      scheduledAt: new Date(now + 4 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date(now).toISOString(),
      teamA: TEAM_KINGS,
      teamB: TEAM_LIONS,
      tossWinnerId: TEAM_KINGS.id,
      tossDecision: 'bat',
      currentInnings: 1,
      battingTeamId: TEAM_KINGS.id,
      bowlingTeamId: TEAM_LIONS.id,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      overs: '0.0',
      runRate: 0,
      requiredRunRate: null,
      target: null,
      resultText: null,
      playerOfTheMatch: null,
      currentPartnership: null,
      recentBalls: [],
      lastEventSeq: 0,
      lastEventTimestamp: now,
      simulatorActive: false,
    },
    squads: { teamA: KINGS_SQUAD, teamB: LIONS_SQUAD },
    innings: [],
  };

  const completedInnings1: InningsSummaryDTO = {
    inningsNumber: 1,
    battingTeamId: TEAM_KINGS.id,
    bowlingTeamId: TEAM_TITANS.id,
    runs: 184,
    wickets: 6,
    legalBalls: 120,
    overs: '20.0',
    runRate: 9.2,
    extras: { wides: 6, noBalls: 1, byes: 2, legByes: 3, total: 12 },
    batters: [
      { playerId: 'ck-1', name: 'Ruturaj Sen', runs: 68, balls: 44, fours: 8, sixes: 2, strikeRate: 154.55, isOut: true, dismissal: 'c Bedi b Grant', isOnStrike: false, isActive: false, battingOrder: 1 },
      { playerId: 'ck-2', name: 'Devon Brooks', runs: 31, balls: 24, fours: 4, sixes: 1, strikeRate: 129.17, isOut: true, dismissal: 'b Zaid', isOnStrike: false, isActive: false, battingOrder: 2 },
      { playerId: 'ck-3', name: 'Shivam Bose', runs: 49, balls: 28, fours: 3, sixes: 4, strikeRate: 175.0, isOut: true, dismissal: 'lbw b Reed', isOnStrike: false, isActive: false, battingOrder: 3 },
      { playerId: 'ck-4', name: 'Ravindra Jade', runs: 24, balls: 15, fours: 2, sixes: 1, strikeRate: 160.0, isOut: false, dismissal: 'not out', isOnStrike: false, isActive: false, battingOrder: 4 },
    ],
    bowlers: [
      { playerId: 'bt-8', name: 'Mohammed Zaid', overs: '4.0', legalBalls: 24, maidens: 0, runsConceded: 34, wickets: 2, economy: 8.5, wides: 2, noBalls: 0, isActive: false },
      { playerId: 'bt-10', name: 'Lockie Grant', overs: '4.0', legalBalls: 24, maidens: 0, runsConceded: 38, wickets: 2, economy: 9.5, wides: 1, noBalls: 1, isActive: false },
      { playerId: 'bt-6', name: 'Cameron Reed', overs: '4.0', legalBalls: 24, maidens: 0, runsConceded: 41, wickets: 1, economy: 10.25, wides: 1, noBalls: 0, isActive: false },
    ],
    fallOfWickets: [
      { wicketNumber: 1, runs: 58, overs: '6.4', batterId: 'ck-2', batterName: 'Devon Brooks', bowlerName: 'Mohammed Zaid', dismissal: 'b Zaid' },
      { wicketNumber: 2, runs: 132, overs: '14.2', batterId: 'ck-1', batterName: 'Ruturaj Sen', bowlerName: 'Lockie Grant', dismissal: 'c Bedi b Grant' },
      { wicketNumber: 3, runs: 161, overs: '17.5', batterId: 'ck-3', batterName: 'Shivam Bose', bowlerName: 'Cameron Reed', dismissal: 'lbw b Reed' },
    ],
    partnerships: [
      { wicketNumber: 1, batter1Id: 'ck-1', batter1Name: 'Ruturaj Sen', batter2Id: 'ck-2', batter2Name: 'Devon Brooks', runs: 58, balls: 40 },
      { wicketNumber: 2, batter1Id: 'ck-1', batter1Name: 'Ruturaj Sen', batter2Id: 'ck-3', batter2Name: 'Shivam Bose', runs: 74, balls: 46 },
    ],
    overSummaries: Array.from({ length: 20 }, (_, i) => {
      const runs = [6, 8, 12, 7, 10, 9, 6, 11, 8, 14, 9, 7, 13, 8, 10, 6, 11, 9, 10, 10][i];
      return { overNumber: i + 1, runs, wickets: i === 6 || i === 13 || i === 17 ? 1 : 0, balls: [], totalScoreAtEnd: 0 };
    }),
    isCompleted: true,
  };

  let acc = 0;
  for (const ov of completedInnings1.overSummaries) {
    acc += ov.runs;
    ov.totalScoreAtEnd = acc;
  }

  const completedInnings2: InningsSummaryDTO = {
    inningsNumber: 2,
    battingTeamId: TEAM_TITANS.id,
    bowlingTeamId: TEAM_KINGS.id,
    runs: 171,
    wickets: 8,
    legalBalls: 120,
    overs: '20.0',
    runRate: 8.55,
    extras: { wides: 5, noBalls: 0, byes: 1, legByes: 2, total: 8 },
    batters: [
      { playerId: 'bt-1', name: 'Virat Bedi', runs: 62, balls: 41, fours: 7, sixes: 2, strikeRate: 151.22, isOut: true, dismissal: 'c Sen b Jade', isOnStrike: false, isActive: false, battingOrder: 1 },
      { playerId: 'bt-2', name: 'Faf Carter', runs: 28, balls: 21, fours: 3, sixes: 1, strikeRate: 133.33, isOut: true, dismissal: 'b Chahal', isOnStrike: false, isActive: false, battingOrder: 2 },
      { playerId: 'bt-4', name: 'Glenn Hayes', runs: 44, balls: 25, fours: 4, sixes: 3, strikeRate: 176.0, isOut: true, dismissal: 'c Das b Chahal', isOnStrike: false, isActive: false, battingOrder: 3 },
    ],
    bowlers: [
      { playerId: 'ck-4', name: 'Ravindra Jade', overs: '4.0', legalBalls: 24, maidens: 0, runsConceded: 27, wickets: 3, economy: 6.75, wides: 1, noBalls: 0, isActive: false },
      { playerId: 'ck-6', name: 'Deepak Chahal', overs: '4.0', legalBalls: 24, maidens: 0, runsConceded: 35, wickets: 3, economy: 8.75, wides: 2, noBalls: 0, isActive: false },
    ],
    fallOfWickets: [
      { wicketNumber: 1, runs: 49, overs: '6.1', batterId: 'bt-2', batterName: 'Faf Carter', bowlerName: 'Deepak Chahal', dismissal: 'b Chahal' },
      { wicketNumber: 2, runs: 118, overs: '13.4', batterId: 'bt-1', batterName: 'Virat Bedi', bowlerName: 'Ravindra Jade', dismissal: 'c Sen b Jade' },
    ],
    partnerships: [
      { wicketNumber: 1, batter1Id: 'bt-1', batter1Name: 'Virat Bedi', batter2Id: 'bt-2', batter2Name: 'Faf Carter', runs: 49, balls: 37 },
    ],
    overSummaries: Array.from({ length: 20 }, (_, i) => {
      const runs = [7, 9, 8, 6, 11, 8, 7, 10, 9, 8, 11, 7, 9, 8, 6, 10, 12, 7, 9, 9][i];
      return { overNumber: i + 1, runs, wickets: i === 5 || i === 12 ? 1 : 0, balls: [], totalScoreAtEnd: 0 };
    }),
    target: 185,
    isCompleted: true,
  };
  let acc2 = 0;
  for (const ov of completedInnings2.overSummaries) {
    acc2 += ov.runs;
    ov.totalScoreAtEnd = acc2;
  }

  const completedMatch: SeedMatchBundle = {
    match: {
      id: 'ck-vs-bt-t20',
      title: 'Chennai Kings vs Bengaluru Titans',
      series: 'Krikbuzz Premier T20 — Match 13',
      format: 'T20',
      oversLimit: 20,
      venue: 'M. Chinnaswamy Stadium',
      city: 'Bengaluru',
      status: 'completed',
      scheduledAt: new Date(now - 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date(now - 20 * 60 * 60 * 1000).toISOString(),
      teamA: TEAM_KINGS,
      teamB: TEAM_TITANS,
      tossWinnerId: TEAM_KINGS.id,
      tossDecision: 'bat',
      currentInnings: 2,
      battingTeamId: TEAM_TITANS.id,
      bowlingTeamId: TEAM_KINGS.id,
      runs: 171,
      wickets: 8,
      legalBalls: 120,
      overs: '20.0',
      runRate: 8.55,
      requiredRunRate: null,
      target: 185,
      resultText: 'Chennai Kings won by 13 runs',
      playerOfTheMatch: 'Ruturaj Sen (68 off 44)',
      currentPartnership: null,
      recentBalls: [],
      lastEventSeq: 0,
      lastEventTimestamp: now - 20 * 60 * 60 * 1000,
      simulatorActive: false,
    },
    squads: { teamA: KINGS_SQUAD, teamB: TITANS_SQUAD },
    innings: [completedInnings1, completedInnings2],
  };

  return [demoMatch, upcomingMatch, completedMatch];
}

export function formatOvers(legalBalls: number): string {
  const completed = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return `${completed}.${rem}`;
}

export function calcRunRate(runs: number, legalBalls: number): number {
  if (legalBalls <= 0) return 0;
  return Number(((runs / legalBalls) * 6).toFixed(2));
}
