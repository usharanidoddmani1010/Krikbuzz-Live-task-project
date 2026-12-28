import type {
  BallDTO,
  CommentaryDTO,
  DeliveryType,
  InningsSummaryDTO,
  MatchDTO,
  OverSummary,
  PlayerDefinition,
} from '../../shared/types.ts';
import { config } from '../config.ts';
import { logger } from '../logger.ts';
import { dataStore } from '../store/db.ts';
import { calcRunRate, createInitialDemoInnings, formatOvers } from './cricketData.ts';
import { generateAICommentaryLine } from './gemini.ts';
import {
  resolveFirstInningsRunsPredictions,
  resolveMatchEndPredictions,
  resolveNextWicketPredictions,
} from './predictions.ts';

export interface SimulatorBroadcastHooks {
  onBall: (matchId: string, ball: BallDTO) => void;
  onCommentary: (matchId: string, commentary: CommentaryDTO) => void;
  onScorecard: (matchId: string, match: MatchDTO, innings: InningsSummaryDTO[]) => void;
  onStatus: (matchId: string, status: MatchDTO['status'], resultText: string | null) => void;
}

export interface DeliveryOutcome {
  deliveryType: DeliveryType;
  runsScored: number; // off the bat
  extras: number;
  totalRuns: number;
  isLegal: boolean;
  isWicket: boolean;
  isBoundary: boolean;
  shortLabel: string;
  dismissalKind?: string;
}

export function rollDeliveryOutcome(phase: 'powerplay' | 'middle' | 'death', rng = Math.random): DeliveryOutcome {
  const r = rng();
  if (phase === 'powerplay') {
    if (r < 0.30) return { deliveryType: 'dot', runsScored: 0, extras: 0, totalRuns: 0, isLegal: true, isWicket: false, isBoundary: false, shortLabel: '0' };
    if (r < 0.56) return { deliveryType: 'single', runsScored: 1, extras: 0, totalRuns: 1, isLegal: true, isWicket: false, isBoundary: false, shortLabel: '1' };
    if (r < 0.65) return { deliveryType: 'double', runsScored: 2, extras: 0, totalRuns: 2, isLegal: true, isWicket: false, isBoundary: false, shortLabel: '2' };
    if (r < 0.67) return { deliveryType: 'triple', runsScored: 3, extras: 0, totalRuns: 3, isLegal: true, isWicket: false, isBoundary: false, shortLabel: '3' };
    if (r < 0.81) return { deliveryType: 'four', runsScored: 4, extras: 0, totalRuns: 4, isLegal: true, isWicket: false, isBoundary: true, shortLabel: '4' };
    if (r < 0.87) return { deliveryType: 'six', runsScored: 6, extras: 0, totalRuns: 6, isLegal: true, isWicket: false, isBoundary: true, shortLabel: '6' };
    if (r < 0.92) return { deliveryType: 'wicket', runsScored: 0, extras: 0, totalRuns: 0, isLegal: true, isWicket: true, isBoundary: false, shortLabel: 'W', dismissalKind: pickDismissal(rng) };
    if (r < 0.955) return { deliveryType: 'wide', runsScored: 0, extras: 1, totalRuns: 1, isLegal: false, isWicket: false, isBoundary: false, shortLabel: 'WD' };
    if (r < 0.97) return { deliveryType: 'no-ball', runsScored: 0, extras: 1, totalRuns: 1, isLegal: false, isWicket: false, isBoundary: false, shortLabel: 'NB' };
    if (r < 0.985) return { deliveryType: 'bye', runsScored: 0, extras: 1, totalRuns: 1, isLegal: true, isWicket: false, isBoundary: false, shortLabel: 'B1' };
    return { deliveryType: 'leg-bye', runsScored: 0, extras: 1, totalRuns: 1, isLegal: true, isWicket: false, isBoundary: false, shortLabel: 'LB1' };
  }

  if (phase === 'death') {
    if (r < 0.21) return { deliveryType: 'dot', runsScored: 0, extras: 0, totalRuns: 0, isLegal: true, isWicket: false, isBoundary: false, shortLabel: '0' };
    if (r < 0.44) return { deliveryType: 'single', runsScored: 1, extras: 0, totalRuns: 1, isLegal: true, isWicket: false, isBoundary: false, shortLabel: '1' };
    if (r < 0.55) return { deliveryType: 'double', runsScored: 2, extras: 0, totalRuns: 2, isLegal: true, isWicket: false, isBoundary: false, shortLabel: '2' };
    if (r < 0.57) return { deliveryType: 'triple', runsScored: 3, extras: 0, totalRuns: 3, isLegal: true, isWicket: false, isBoundary: false, shortLabel: '3' };
    if (r < 0.72) return { deliveryType: 'four', runsScored: 4, extras: 0, totalRuns: 4, isLegal: true, isWicket: false, isBoundary: true, shortLabel: '4' };
    if (r < 0.84) return { deliveryType: 'six', runsScored: 6, extras: 0, totalRuns: 6, isLegal: true, isWicket: false, isBoundary: true, shortLabel: '6' };
    if (r < 0.92) return { deliveryType: 'wicket', runsScored: 0, extras: 0, totalRuns: 0, isLegal: true, isWicket: true, isBoundary: false, shortLabel: 'W', dismissalKind: pickDismissal(rng) };
    if (r < 0.955) return { deliveryType: 'wide', runsScored: 0, extras: 1, totalRuns: 1, isLegal: false, isWicket: false, isBoundary: false, shortLabel: 'WD' };
    if (r < 0.975) return { deliveryType: 'no-ball', runsScored: 0, extras: 1, totalRuns: 1, isLegal: false, isWicket: false, isBoundary: false, shortLabel: 'NB' };
    if (r < 0.988) return { deliveryType: 'bye', runsScored: 0, extras: 1, totalRuns: 1, isLegal: true, isWicket: false, isBoundary: false, shortLabel: 'B1' };
    return { deliveryType: 'leg-bye', runsScored: 0, extras: 1, totalRuns: 1, isLegal: true, isWicket: false, isBoundary: false, shortLabel: 'LB1' };
  }

  // middle overs
  if (r < 0.28) return { deliveryType: 'dot', runsScored: 0, extras: 0, totalRuns: 0, isLegal: true, isWicket: false, isBoundary: false, shortLabel: '0' };
  if (r < 0.62) return { deliveryType: 'single', runsScored: 1, extras: 0, totalRuns: 1, isLegal: true, isWicket: false, isBoundary: false, shortLabel: '1' };
  if (r < 0.72) return { deliveryType: 'double', runsScored: 2, extras: 0, totalRuns: 2, isLegal: true, isWicket: false, isBoundary: false, shortLabel: '2' };
  if (r < 0.74) return { deliveryType: 'triple', runsScored: 3, extras: 0, totalRuns: 3, isLegal: true, isWicket: false, isBoundary: false, shortLabel: '3' };
  if (r < 0.84) return { deliveryType: 'four', runsScored: 4, extras: 0, totalRuns: 4, isLegal: true, isWicket: false, isBoundary: true, shortLabel: '4' };
  if (r < 0.89) return { deliveryType: 'six', runsScored: 6, extras: 0, totalRuns: 6, isLegal: true, isWicket: false, isBoundary: true, shortLabel: '6' };
  if (r < 0.945) return { deliveryType: 'wicket', runsScored: 0, extras: 0, totalRuns: 0, isLegal: true, isWicket: true, isBoundary: false, shortLabel: 'W', dismissalKind: pickDismissal(rng) };
  if (r < 0.97) return { deliveryType: 'wide', runsScored: 0, extras: 1, totalRuns: 1, isLegal: false, isWicket: false, isBoundary: false, shortLabel: 'WD' };
  if (r < 0.985) return { deliveryType: 'no-ball', runsScored: 0, extras: 1, totalRuns: 1, isLegal: false, isWicket: false, isBoundary: false, shortLabel: 'NB' };
  if (r < 0.992) return { deliveryType: 'bye', runsScored: 0, extras: 1, totalRuns: 1, isLegal: true, isWicket: false, isBoundary: false, shortLabel: 'B1' };
  return { deliveryType: 'leg-bye', runsScored: 0, extras: 1, totalRuns: 1, isLegal: true, isWicket: false, isBoundary: false, shortLabel: 'LB1' };
}

function pickDismissal(rng = Math.random): string {
  const r = rng();
  if (r < 0.48) return 'caught';
  if (r < 0.72) return 'bowled';
  if (r < 0.88) return 'lbw';
  return 'run out';
}

function buildBallCommentaryText(
  bowlerName: string,
  batterName: string,
  outcome: DeliveryOutcome,
  dismissalText: string | null
): string {
  switch (outcome.deliveryType) {
    case 'dot':
      return `${bowlerName} to ${batterName}, no run. Good length outside off, defended solidly back down the pitch.`;
    case 'single':
      return `${bowlerName} to ${batterName}, 1 run. Worked neatly into the gap at mid-wicket for a brisk single.`;
    case 'double':
      return `${bowlerName} to ${batterName}, 2 runs. Driven through cover-point; sharp running brings them back for two.`;
    case 'triple':
      return `${bowlerName} to ${batterName}, 3 runs. Timed brilliantly past backward point and chased down near the rope.`;
    case 'four':
      return `${bowlerName} to ${batterName}, FOUR! Cracked away with pure timing and races to the boundary fence.`;
    case 'six':
      return `${bowlerName} to ${batterName}, SIX! Launched high over long-on and deep into the night stands!`;
    case 'wicket':
      return `OUT! ${bowlerName} strikes — ${batterName} departs (${dismissalText || 'out'}). Huge moment in the match!`;
    case 'wide':
      return `${bowlerName} to ${batterName}, WIDE. Drifts down the leg side, extra run and ball to be re-bowled.`;
    case 'no-ball':
      return `${bowlerName} to ${batterName}, NO BALL! Overstepped the popping crease; 1 extra added.`;
    case 'bye':
      return `${bowlerName} to ${batterName}, 1 bye. Beats the outside edge and the keeper lets them scamper through.`;
    case 'leg-bye':
      return `${bowlerName} to ${batterName}, 1 leg-bye. Clips the pad and rolls into the off side for one.`;
  }
}

export function applyDeliveryToInnings(params: {
  match: MatchDTO;
  innings: InningsSummaryDTO;
  battingSquad: PlayerDefinition[];
  bowlingSquad: PlayerDefinition[];
  outcome: DeliveryOutcome;
  timestamp: number;
}): {
  ball: BallDTO;
  commentary: CommentaryDTO;
  overEnded: boolean;
  inningsEnded: boolean;
  dismissedBatterName: string | null;
} {
  const { match, innings, battingSquad, bowlingSquad, outcome, timestamp } = params;

  const striker = innings.batters.find((b) => b.isActive && b.isOnStrike) || innings.batters.find((b) => b.isActive)!;
  const nonStriker =
    innings.batters.find((b) => b.isActive && b.playerId !== striker.playerId) || striker;
  const bowler = innings.bowlers.find((b) => b.isActive)!;

  const overNumber = Math.floor(innings.legalBalls / 6);
  const ballInOver = outcome.isLegal ? (innings.legalBalls % 6) + 1 : innings.legalBalls % 6;
  const displayOver = `${overNumber}.${ballInOver}`;

  // Ensure over summary record exists
  let overSummary: OverSummary | undefined = innings.overSummaries.find((o) => o.overNumber === overNumber + 1);
  if (!overSummary) {
    overSummary = { overNumber: overNumber + 1, runs: 0, wickets: 0, balls: [], totalScoreAtEnd: innings.runs };
    innings.overSummaries.push(overSummary);
  }

  // Update extras and totals
  innings.runs += outcome.totalRuns;
  if (outcome.isLegal) {
    innings.legalBalls += 1;
    striker.balls += 1;
    bowler.legalBalls += 1;
  }

  if (outcome.deliveryType === 'wide') {
    innings.extras.wides += outcome.extras;
    innings.extras.total += outcome.extras;
    bowler.wides += 1;
    bowler.runsConceded += outcome.extras;
  } else if (outcome.deliveryType === 'no-ball') {
    innings.extras.noBalls += outcome.extras;
    innings.extras.total += outcome.extras;
    bowler.noBalls += 1;
    bowler.runsConceded += outcome.extras;
  } else if (outcome.deliveryType === 'bye') {
    innings.extras.byes += outcome.extras;
    innings.extras.total += outcome.extras;
  } else if (outcome.deliveryType === 'leg-bye') {
    innings.extras.legByes += outcome.extras;
    innings.extras.total += outcome.extras;
  } else {
    striker.runs += outcome.runsScored;
    if (outcome.deliveryType === 'four') striker.fours += 1;
    if (outcome.deliveryType === 'six') striker.sixes += 1;
    bowler.runsConceded += outcome.runsScored;
  }

  // Update current partnership
  let partnership = innings.partnerships[innings.partnerships.length - 1];
  if (partnership) {
    partnership.runs += outcome.totalRuns;
    if (outcome.isLegal) partnership.balls += 1;
  }

  // Update striker SR
  striker.strikeRate = striker.balls > 0 ? Number(((striker.runs / striker.balls) * 100).toFixed(2)) : 0;

  let dismissalText: string | null = null;
  let dismissedBatterName: string | null = null;

  if (outcome.isWicket) {
    innings.wickets += 1;
    overSummary.wickets += 1;
    const kind = outcome.dismissalKind || 'caught';
    const fielder = bowlingSquad.find((p) => p.id !== bowler.playerId)?.name.split(' ').pop() || 'Sub';
    dismissalText =
      kind === 'bowled'
        ? `b ${bowler.name}`
        : kind === 'lbw'
        ? `lbw b ${bowler.name}`
        : kind === 'run out'
        ? `run out (${fielder})`
        : `c ${fielder} b ${bowler.name}`;

    if (kind !== 'run out') {
      bowler.wickets += 1;
    }

    striker.isOut = true;
    striker.isActive = false;
    striker.isOnStrike = false;
    striker.dismissal = dismissalText;
    dismissedBatterName = striker.name;

    innings.fallOfWickets.push({
      wicketNumber: innings.wickets,
      runs: innings.runs,
      overs: formatOvers(innings.legalBalls),
      batterId: striker.playerId,
      batterName: striker.name,
      bowlerName: bowler.name,
      dismissal: dismissalText,
    });

    // Bring in next batter if innings not all out
    if (innings.wickets < 10) {
      const usedIds = new Set(innings.batters.map((b) => b.playerId));
      const nextPlayer = battingSquad.find((p) => !usedIds.has(p.id));
      if (nextPlayer) {
        innings.batters.push({
          playerId: nextPlayer.id,
          name: nextPlayer.name,
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          strikeRate: 0,
          isOut: false,
          dismissal: 'not out',
          isOnStrike: true,
          isActive: true,
          battingOrder: innings.batters.length + 1,
        });
        innings.partnerships.push({
          wicketNumber: innings.wickets + 1,
          batter1Id: nextPlayer.id,
          batter1Name: nextPlayer.name,
          batter2Id: nonStriker.playerId,
          batter2Name: nonStriker.name,
          runs: 0,
          balls: 0,
        });
      }
    }
  } else {
    // Rotate strike on odd runs (bat runs, byes, leg-byes)
    const runDeltaForRotation =
      outcome.deliveryType === 'bye' || outcome.deliveryType === 'leg-bye'
        ? outcome.extras
        : outcome.runsScored;
    if (runDeltaForRotation % 2 === 1 && striker.playerId !== nonStriker.playerId) {
      striker.isOnStrike = false;
      nonStriker.isOnStrike = true;
    }
  }

  // Update bowler stats
  bowler.overs = formatOvers(bowler.legalBalls);
  bowler.economy = bowler.legalBalls > 0 ? Number(((bowler.runsConceded / bowler.legalBalls) * 6).toFixed(2)) : 0;

  // Update over summary & innings aggregates
  overSummary.runs += outcome.totalRuns;
  overSummary.balls.push(outcome.shortLabel);
  overSummary.totalScoreAtEnd = innings.runs;

  innings.overs = formatOvers(innings.legalBalls);
  innings.runRate = calcRunRate(innings.runs, innings.legalBalls);

  const overEnded = outcome.isLegal && innings.legalBalls > 0 && innings.legalBalls % 6 === 0;
  if (overEnded) {
    if (overSummary.runs === 0) {
      bowler.maidens += 1;
    }
    // End-of-over strike swap
    const active = innings.batters.filter((b) => b.isActive);
    if (active.length === 2) {
      const s = active[0].isOnStrike;
      active[0].isOnStrike = !s;
      active[1].isOnStrike = s;
    }
  }

  // Determine if innings ended
  const chasedTarget =
    innings.inningsNumber === 2 && typeof innings.target === 'number' && innings.runs >= innings.target;
  const inningsEnded =
    innings.wickets >= 10 || innings.legalBalls >= match.oversLimit * 6 || chasedTarget;

  if (overEnded && !inningsEnded) {
    // Rotate bowler (never bowl consecutive overs; respect 4-over cap in T20)
    const maxOversBalls = match.format === 'T20' ? 24 : 60;
    const pool = bowlingSquad.filter((p) => p.role === 'Bowler' || p.role === 'All-rounder');
    const candidates = (pool.length >= 2 ? pool : bowlingSquad).filter((p) => {
      if (p.id === bowler.playerId) return false;
      const existing = innings.bowlers.find((b) => b.playerId === p.id);
      return !existing || existing.legalBalls < maxOversBalls;
    });
    const nextDef =
      candidates[Math.floor(innings.legalBalls / 6) % Math.max(1, candidates.length)] ||
      bowlingSquad.find((p) => p.id !== bowler.playerId)!;

    bowler.isActive = false;
    let nextBowler = innings.bowlers.find((b) => b.playerId === nextDef.id);
    if (!nextBowler) {
      nextBowler = {
        playerId: nextDef.id,
        name: nextDef.name,
        overs: '0.0',
        legalBalls: 0,
        maidens: 0,
        runsConceded: 0,
        wickets: 0,
        economy: 0,
        wides: 0,
        noBalls: 0,
        isActive: true,
      };
      innings.bowlers.push(nextBowler);
    } else {
      nextBowler.isActive = true;
    }
  }

  const nextSeq = match.lastEventSeq + 1;
  const scoreAfter = `${innings.runs}/${innings.wickets}`;
  const eventId = `evt_${match.id}_${nextSeq}`;
  const commentaryText = buildBallCommentaryText(bowler.name, striker.name, outcome, dismissalText);

  const ball: BallDTO = {
    id: eventId,
    eventId,
    seq: nextSeq,
    matchId: match.id,
    inningsNumber: innings.inningsNumber,
    overNumber,
    ballInOver,
    displayOver,
    deliveryType: outcome.deliveryType,
    runsScored: outcome.runsScored,
    extras: outcome.extras,
    totalRuns: outcome.totalRuns,
    isLegal: outcome.isLegal,
    isWicket: outcome.isWicket,
    isBoundary: outcome.isBoundary,
    dismissalText,
    batterId: striker.playerId,
    batterName: striker.name,
    nonStrikerId: nonStriker.playerId,
    nonStrikerName: nonStriker.name,
    bowlerId: bowler.playerId,
    bowlerName: bowler.name,
    shortLabel: outcome.shortLabel,
    scoreAfter,
    commentaryText,
    timestamp,
    createdAt: new Date(timestamp).toISOString(),
  };

  const commentary: CommentaryDTO = {
    id: `com_${match.id}_${nextSeq}`,
    eventId: `com_${match.id}_${nextSeq}`,
    seq: nextSeq,
    matchId: match.id,
    inningsNumber: innings.inningsNumber,
    displayOver,
    text: commentaryText,
    tag: outcome.isWicket ? 'wicket' : outcome.isBoundary ? 'boundary' : 'ball',
    source: 'simulator',
    timestamp,
    createdAt: new Date(timestamp).toISOString(),
  };

  // Update match headline state
  match.runs = innings.runs;
  match.wickets = innings.wickets;
  match.legalBalls = innings.legalBalls;
  match.overs = innings.overs;
  match.runRate = innings.runRate;
  match.lastEventSeq = nextSeq;
  match.lastEventTimestamp = timestamp;
  match.updatedAt = new Date(timestamp).toISOString();

  if (match.target !== null && match.currentInnings === 2) {
    const ballsLeft = Math.max(0, match.oversLimit * 6 - match.legalBalls);
    const runsNeeded = Math.max(0, match.target - match.runs);
    match.requiredRunRate = ballsLeft > 0 ? Number(((runsNeeded / ballsLeft) * 6).toFixed(2)) : null;
  } else {
    match.requiredRunRate = null;
  }

  const activePart = innings.partnerships[innings.partnerships.length - 1];
  match.currentPartnership = activePart
    ? {
        runs: activePart.runs,
        balls: activePart.balls,
        batter1Name: activePart.batter1Name,
        batter2Name: activePart.batter2Name,
      }
    : null;

  match.recentBalls = [ball, ...match.recentBalls].slice(0, 12);

  return { ball, commentary, overEnded, inningsEnded, dismissedBatterName };
}

class CricketSimulator {
  private timers = new Map<string, NodeJS.Timeout>();
  private ticking = new Set<string>();
  private hooks: SimulatorBroadcastHooks | null = null;

  registerHooks(hooks: SimulatorBroadcastHooks): void {
    this.hooks = hooks;
  }

  getActiveMatchIds(): string[] {
    return Array.from(this.timers.keys());
  }

  isRunning(matchId: string): boolean {
    return this.timers.has(matchId);
  }

  async resumeActiveMatchesOnBoot(): Promise<void> {
    try {
      const matches = await dataStore.listMatches();
      for (const m of matches) {
        if (m.status === 'live' && m.id) {
          try {
            await this.start(m.id);
          } catch (err) {
            logger.warn(`Could not resume simulator for match "${m.id}"`, {
              error: err instanceof Error ? err.message : String(err),
            });
          }
        }
      }
    } catch (err) {
      logger.warn('Failed to list active matches on boot', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  async start(matchId: string): Promise<boolean> {
    // Strict duplicate-instance guard
    if (this.timers.has(matchId)) {
      return true;
    }

    const stored = await dataStore.getMatch(matchId);
    if (!stored) return false;

    const { match, squads } = stored;
    if (match.status === 'completed') {
      return false;
    }

    match.status = 'live';
    match.simulatorActive = true;
    await dataStore.upsertMatch(match, squads, stored.simulatorState);

    let innings = await dataStore.getInningsForMatch(matchId);
    if (innings.length === 0) {
      const firstInn = createInitialDemoInnings(
        match.battingTeamId,
        match.bowlingTeamId,
        match.bowlingTeamId === match.teamA.id ? squads.teamA : squads.teamB,
        match.battingTeamId === match.teamA.id ? squads.teamA : squads.teamB,
        1
      );
      await dataStore.upsertInnings(matchId, firstInn);
      innings = [firstInn];
    }

    this.hooks?.onStatus(matchId, 'live', null);
    this.hooks?.onScorecard(matchId, match, innings);

    const interval = setInterval(() => {
      void this.tick(matchId);
    }, config.ballIntervalMs);

    this.timers.set(matchId, interval);
    logger.info('Started backend cricket simulator', { matchId, intervalMs: config.ballIntervalMs });
    return true;
  }

  async pause(matchId: string): Promise<boolean> {
    const timer = this.timers.get(matchId);
    if (timer) {
      clearInterval(timer);
      this.timers.delete(matchId);
    }
    const stored = await dataStore.getMatch(matchId);
    if (!stored) return false;
    stored.match.status = 'paused';
    stored.match.simulatorActive = false;
    await dataStore.upsertMatch(stored.match, stored.squads, stored.simulatorState);
    this.hooks?.onStatus(matchId, 'paused', stored.match.resultText);
    logger.info('Paused backend cricket simulator', { matchId });
    return true;
  }

  async stop(matchId: string): Promise<boolean> {
    const timer = this.timers.get(matchId);
    if (timer) {
      clearInterval(timer);
      this.timers.delete(matchId);
    }
    const stored = await dataStore.getMatch(matchId);
    if (!stored) return false;
    stored.match.status = 'paused';
    stored.match.simulatorActive = false;
    await dataStore.upsertMatch(stored.match, stored.squads, stored.simulatorState);
    this.hooks?.onStatus(matchId, 'paused', stored.match.resultText);
    return true;
  }

  async resetAndStart(matchId: string): Promise<boolean> {
    await this.stop(matchId);
    const stored = await dataStore.getMatch(matchId);
    if (!stored) return false;

    const { match, squads } = stored;
    await dataStore.clearMatchEvents(matchId);

    match.status = 'live';
    match.currentInnings = 1;
    match.battingTeamId = match.teamA.id;
    match.bowlingTeamId = match.teamB.id;
    match.runs = 0;
    match.wickets = 0;
    match.legalBalls = 0;
    match.overs = '0.0';
    match.runRate = 0;
    match.requiredRunRate = null;
    match.target = null;
    match.resultText = null;
    match.playerOfTheMatch = null;
    match.recentBalls = [];
    match.lastEventSeq = 0;
    match.lastEventTimestamp = Date.now();
    match.simulatorActive = true;

    const inn1 = createInitialDemoInnings(match.teamA.id, match.teamB.id, squads.teamB, squads.teamA, 1);
    match.currentPartnership = {
      runs: 0,
      balls: 0,
      batter1Name: inn1.batters[0].name,
      batter2Name: inn1.batters[1].name,
    };

    await dataStore.upsertMatch(match, squads, null);
    await dataStore.upsertInnings(matchId, inn1);
    return this.start(matchId);
  }

  stopAll(): void {
    for (const [matchId, timer] of this.timers.entries()) {
      clearInterval(timer);
      this.timers.delete(matchId);
    }
    logger.info('All simulator instances stopped.');
  }

  private async tick(matchId: string): Promise<void> {
    if (this.ticking.has(matchId)) return;
    this.ticking.add(matchId);

    try {
      const stored = await dataStore.getMatch(matchId);
      if (!stored || stored.match.status !== 'live') {
        const timer = this.timers.get(matchId);
        if (timer) {
          clearInterval(timer);
          this.timers.delete(matchId);
        }
        return;
      }

      const { match, squads } = stored;
      const inningsList = await dataStore.getInningsForMatch(matchId);
      let currentInn = inningsList.find((i) => i.inningsNumber === match.currentInnings);
      if (!currentInn) {
        currentInn = createInitialDemoInnings(
          match.battingTeamId,
          match.bowlingTeamId,
          match.bowlingTeamId === match.teamA.id ? squads.teamA : squads.teamB,
          match.battingTeamId === match.teamA.id ? squads.teamA : squads.teamB,
          match.currentInnings,
          match.target ?? undefined
        );
        inningsList.push(currentInn);
      }

      const completedOvers = Math.floor(currentInn.legalBalls / 6);
      const phase: 'powerplay' | 'middle' | 'death' =
        completedOvers < 6 ? 'powerplay' : completedOvers >= 15 ? 'death' : 'middle';

      const battingSquad = match.battingTeamId === match.teamA.id ? squads.teamA : squads.teamB;
      const bowlingSquad = match.bowlingTeamId === match.teamA.id ? squads.teamA : squads.teamB;

      const outcome = rollDeliveryOutcome(phase);
      const { ball, commentary, overEnded, inningsEnded, dismissedBatterName } = applyDeliveryToInnings({
        match,
        innings: currentInn,
        battingSquad,
        bowlingSquad,
        outcome,
        timestamp: Date.now(),
      });

      await dataStore.saveBall(ball);
      await dataStore.saveCommentary(commentary);
      await dataStore.upsertInnings(matchId, currentInn);
      await dataStore.upsertMatch(match, squads, stored.simulatorState);

      this.hooks?.onBall(matchId, ball);
      this.hooks?.onCommentary(matchId, commentary);

      // Resolve next-wicket predictions immediately when a wicket falls
      if (dismissedBatterName && ball.dismissalText) {
        void resolveNextWicketPredictions(matchId, dismissedBatterName, ball.bowlerName, ball.dismissalText);
      }

      // Optional non-blocking AI commentary enhancement (opt-in via AUTO_AI_COMMENTARY=true to preserve Gemini quota)
      if (config.autoAiCommentary && (ball.isWicket || ball.isBoundary || overEnded)) {
        void generateAICommentaryLine(match, ball, inningsList).then(async (aiRes) => {
          if (aiRes.source === 'gemini') {
            const aiEntry: CommentaryDTO = {
              id: `ai_${matchId}_${ball.seq}`,
              eventId: `ai_${matchId}_${ball.seq}`,
              seq: ball.seq,
              matchId,
              inningsNumber: ball.inningsNumber,
              displayOver: ball.displayOver,
              text: aiRes.text,
              tag: 'ai',
              source: 'gemini',
              timestamp: Date.now(),
              createdAt: new Date().toISOString(),
            };
            await dataStore.saveCommentary(aiEntry);
            this.hooks?.onCommentary(matchId, aiEntry);
          }
        });
      }

      // Handle innings end or match end
      if (inningsEnded) {
        currentInn.isCompleted = true;
        await dataStore.upsertInnings(matchId, currentInn);

        if (match.currentInnings === 1) {
          const target = currentInn.runs + 1;
          void resolveFirstInningsRunsPredictions(matchId, currentInn.runs);

          const prevBatting = match.battingTeamId;
          const prevBowling = match.bowlingTeamId;
          match.currentInnings = 2;
          match.battingTeamId = prevBowling;
          match.bowlingTeamId = prevBatting;
          match.target = target;
          match.runs = 0;
          match.wickets = 0;
          match.legalBalls = 0;
          match.overs = '0.0';
          match.runRate = 0;
          match.requiredRunRate = Number((target / match.oversLimit).toFixed(2));

          const newBattingSquad = match.battingTeamId === match.teamA.id ? squads.teamA : squads.teamB;
          const newBowlingSquad = match.bowlingTeamId === match.teamA.id ? squads.teamA : squads.teamB;
          const inn2 = createInitialDemoInnings(
            match.battingTeamId,
            match.bowlingTeamId,
            newBowlingSquad,
            newBattingSquad,
            2,
            target
          );
          inningsList.push(inn2);
          match.currentPartnership = {
            runs: 0,
            balls: 0,
            batter1Name: inn2.batters[0].name,
            batter2Name: inn2.batters[1].name,
          };

          const breakEntry: CommentaryDTO = {
            id: `inn_${matchId}_break`,
            eventId: `inn_${matchId}_break`,
            seq: match.lastEventSeq + 1,
            matchId,
            inningsNumber: 2,
            displayOver: '0.0',
            text: `End of 1st innings! Target set at ${target} runs from ${match.oversLimit} overs. Second innings is underway.`,
            tag: 'innings',
            source: 'simulator',
            timestamp: Date.now(),
            createdAt: new Date().toISOString(),
          };
          match.lastEventSeq += 1;
          await dataStore.saveCommentary(breakEntry);
          await dataStore.upsertInnings(matchId, inn2);
          await dataStore.upsertMatch(match, squads, stored.simulatorState);
          this.hooks?.onCommentary(matchId, breakEntry);
        } else {
          // Match completed
          const inn1 = inningsList.find((i) => i.inningsNumber === 1);
          const teamBat = match.battingTeamId === match.teamA.id ? match.teamA : match.teamB;
          const teamBowl = match.bowlingTeamId === match.teamA.id ? match.teamA : match.teamB;

          let resultText = 'Match tied';
          if (inn1) {
            if (currentInn.runs > inn1.runs) {
              resultText = `${teamBat.name} won by ${10 - currentInn.wickets} wicket${10 - currentInn.wickets === 1 ? '' : 's'}`;
            } else if (inn1.runs > currentInn.runs) {
              resultText = `${teamBowl.name} won by ${inn1.runs - currentInn.runs} run${inn1.runs - currentInn.runs === 1 ? '' : 's'}`;
            }
          }

          match.status = 'completed';
          match.simulatorActive = false;
          match.resultText = resultText;
          match.playerOfTheMatch = pickPlayerOfMatch(inningsList);
          match.requiredRunRate = null;

          const timer = this.timers.get(matchId);
          if (timer) {
            clearInterval(timer);
            this.timers.delete(matchId);
          }

          const endEntry: CommentaryDTO = {
            id: `end_${matchId}`,
            eventId: `end_${matchId}`,
            seq: match.lastEventSeq + 1,
            matchId,
            inningsNumber: 2,
            displayOver: match.overs,
            text: `MATCH COMPLETE — ${resultText}. Player of the Match: ${match.playerOfTheMatch}.`,
            tag: 'innings',
            source: 'simulator',
            timestamp: Date.now(),
            createdAt: new Date().toISOString(),
          };
          match.lastEventSeq += 1;
          await dataStore.saveCommentary(endEntry);
          await dataStore.upsertMatch(match, squads, stored.simulatorState);
          this.hooks?.onCommentary(matchId, endEntry);
          this.hooks?.onStatus(matchId, 'completed', resultText);
          void resolveMatchEndPredictions(match, inningsList);
        }
      }

      this.hooks?.onScorecard(matchId, match, inningsList);
    } catch (err) {
      logger.error(`Simulator tick failed for ${matchId}`, err);
    } finally {
      this.ticking.delete(matchId);
    }
  }
}

function pickPlayerOfMatch(innings: InningsSummaryDTO[]): string {
  let bestScore = -1;
  let bestLabel = 'Rohan Sharma';
  for (const inn of innings) {
    for (const b of inn.batters) {
      const val = b.runs + b.sixes * 3 + b.fours;
      if (val > bestScore) {
        bestScore = val;
        bestLabel = `${b.name} (${b.runs} off ${b.balls})`;
      }
    }
    for (const bw of inn.bowlers) {
      const val = bw.wickets * 25 - bw.runsConceded * 0.2;
      if (val > bestScore) {
        bestScore = val;
        bestLabel = `${bw.name} (${bw.wickets}/${bw.runsConceded})`;
      }
    }
  }
  return bestLabel;
}

export const cricketSimulator = new CricketSimulator();
