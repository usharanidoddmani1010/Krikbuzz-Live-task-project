export type UserRole = 'fan' | 'admin';

export interface UserDTO {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  points: number;
  correctPredictions: number;
  totalPredictions: number;
  accuracy: number;
  createdAt: string;
}

export type MatchStatus = 'upcoming' | 'live' | 'paused' | 'completed';

export type DeliveryType =
  | 'dot'
  | 'single'
  | 'double'
  | 'triple'
  | 'four'
  | 'six'
  | 'wicket'
  | 'wide'
  | 'no-ball'
  | 'bye'
  | 'leg-bye';

export type ConnectionState =
  | 'LIVE'
  | 'CONNECTING'
  | 'RECONNECTING'
  | 'OFFLINE'
  | 'PAUSED'
  | 'COMPLETED';

export interface TeamInfo {
  id: string;
  name: string;
  shortName: string;
  color: string;
  logoUrl: string;
}

export interface PlayerDefinition {
  id: string;
  name: string;
  role: 'Batter' | 'Bowler' | 'All-rounder' | 'Wicketkeeper';
  teamId: string;
  battingStyle: string;
  bowlingStyle: string;
}

export interface BatterStat {
  playerId: string;
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  dismissal: string;
  isOnStrike: boolean;
  isActive: boolean;
  battingOrder: number;
}

export interface BowlerStat {
  playerId: string;
  name: string;
  overs: string;
  legalBalls: number;
  maidens: number;
  runsConceded: number;
  wickets: number;
  economy: number;
  wides: number;
  noBalls: number;
  isActive: boolean;
}

export interface ExtrasBreakdown {
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
  total: number;
}

export interface FallOfWicket {
  wicketNumber: number;
  runs: number;
  overs: string;
  batterId: string;
  batterName: string;
  bowlerName: string;
  dismissal: string;
}

export interface PartnershipStat {
  wicketNumber: number;
  batter1Id: string;
  batter1Name: string;
  batter2Id: string;
  batter2Name: string;
  runs: number;
  balls: number;
}

export interface OverSummary {
  overNumber: number;
  runs: number;
  wickets: number;
  balls: string[];
  totalScoreAtEnd: number;
}

export interface InningsSummaryDTO {
  inningsNumber: 1 | 2;
  battingTeamId: string;
  bowlingTeamId: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  extras: ExtrasBreakdown;
  batters: BatterStat[];
  bowlers: BowlerStat[];
  fallOfWickets: FallOfWicket[];
  partnerships: PartnershipStat[];
  overSummaries: OverSummary[];
  target?: number;
  isCompleted: boolean;
}

export interface MatchDTO {
  id: string;
  title: string;
  series: string;
  format: 'T20' | 'ODI';
  oversLimit: number;
  venue: string;
  city: string;
  status: MatchStatus;
  scheduledAt: string;
  updatedAt: string;
  teamA: TeamInfo;
  teamB: TeamInfo;
  tossWinnerId: string;
  tossDecision: 'bat' | 'bowl';
  currentInnings: 1 | 2;
  battingTeamId: string;
  bowlingTeamId: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  requiredRunRate: number | null;
  target: number | null;
  resultText: string | null;
  playerOfTheMatch: string | null;
  currentPartnership: {
    runs: number;
    balls: number;
    batter1Name: string;
    batter2Name: string;
  } | null;
  recentBalls: BallDTO[];
  lastEventSeq: number;
  lastEventTimestamp: number;
  simulatorActive: boolean;
}

export interface ScorecardDTO {
  match: MatchDTO;
  innings: InningsSummaryDTO[];
  squads: {
    teamA: PlayerDefinition[];
    teamB: PlayerDefinition[];
  };
  serverTimestamp: number;
}

export interface BallDTO {
  id: string;
  eventId: string;
  seq: number;
  matchId: string;
  inningsNumber: 1 | 2;
  overNumber: number;
  ballInOver: number;
  displayOver: string;
  deliveryType: DeliveryType;
  runsScored: number;
  extras: number;
  totalRuns: number;
  isLegal: boolean;
  isWicket: boolean;
  isBoundary: boolean;
  dismissalText: string | null;
  batterId: string;
  batterName: string;
  nonStrikerId: string;
  nonStrikerName: string;
  bowlerId: string;
  bowlerName: string;
  shortLabel: string;
  scoreAfter: string;
  commentaryText: string;
  timestamp: number;
  createdAt: string;
}

export interface CommentaryDTO {
  id: string;
  eventId: string;
  seq: number;
  matchId: string;
  inningsNumber: 1 | 2;
  displayOver: string;
  text: string;
  tag: 'ball' | 'wicket' | 'boundary' | 'milestone' | 'over' | 'innings' | 'ai';
  source: 'simulator' | 'gemini' | 'fallback';
  timestamp: number;
  createdAt: string;
}

export type PredictionCategory = 'winner' | 'total_runs' | 'next_wicket' | 'player_of_match';

export interface PredictionDTO {
  id: string;
  userId: string;
  userName: string;
  matchId: string;
  category: PredictionCategory;
  choice: string;
  locked: boolean;
  status: 'pending' | 'correct' | 'incorrect';
  pointsAwarded: number;
  createdAt: string;
  resolvedAt: string | null;
}

export interface LeaderboardEntryDTO {
  rank: number;
  userId: string;
  userName: string;
  points: number;
  correctPredictions: number;
  totalPredictions: number;
  accuracy: number;
}

export interface ChatMessageDTO {
  id: string;
  eventId: string;
  matchId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  message: string;
  deleted: boolean;
  timestamp: number;
  createdAt: string;
}

export interface AdminStatsDTO {
  usersCount: number;
  matchesCount: number;
  ballsCount: number;
  predictionsCount: number;
  chatMessagesCount: number;
  activeSimulators: string[];
  connectedSockets: number;
  storageMode: 'mongodb' | 'memory';
  redisStatus: 'connected' | 'disabled';
  geminiStatus: 'configured' | 'fallback';
  uptimeSeconds: number;
  users: UserDTO[];
  matches: MatchDTO[];
}
