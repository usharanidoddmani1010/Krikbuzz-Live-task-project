export type ExtraType = 'wide' | 'no-ball' | 'bye' | 'leg-bye';
export type Outcome = { batterRuns: number; extras?: number; extraType?: ExtraType; wicket?: boolean; dismissal?: string };
export type DescribedDelivery = {
  runs: number;
  batterRuns: number;
  extras: number;
  extraType?: ExtraType;
  wicket: boolean;
  dismissal?: string;
  legal: boolean;
};
export type Extras = { wide: number; noBall: number; bye: number; legBye: number };
export type MatchState = {
  innings: number;
  legalBalls: number;
  totalRuns: number;
  wickets: number;
  striker: string;
  nonStriker: string;
  bowler: string;
  nextBatterIndex: number;
  extras: Extras;
};

export const NORTH_XI = ['Arjun Rao', 'Dev Patel', 'Kabir Shah', 'Ishan Das', 'Vikram Sen', 'Nikhil Joshi', 'Aman Gill', 'Ravi Bose', 'Kunal Roy', 'Samar Ali', 'Milan Shah'];
export const SOUTH_XI = ['Arjun Mehta', 'Rohan Singh', 'Ishan Malik', 'Aarav Nair', 'Dev Kapoor', 'Hari Menon', 'Neil Bose', 'Omar Khan', 'Kabir Iyer', 'Zayan Ali', 'Rehan Das'];
export const NORTH_BOWLERS = ['Arjun Rao', 'Nikhil Joshi', 'Aman Gill', 'Ravi Bose', 'Kunal Roy'];
export const SOUTH_BOWLERS = ['Rohan Singh', 'Ishan Malik', 'Aarav Nair', 'Dev Kapoor', 'Arjun Mehta'];

export function battingOrder(innings: number) {
  return innings === 1 ? NORTH_XI : SOUTH_XI;
}

export function bowlingAttack(innings: number) {
  return innings === 1 ? SOUTH_BOWLERS : NORTH_BOWLERS;
}

export function emptyExtras(): Extras {
  return { wide: 0, noBall: 0, bye: 0, legBye: 0 };
}

export function describeDelivery(o: Outcome): DescribedDelivery {
  const illegal = o.extraType === 'wide' || o.extraType === 'no-ball';
  const extras = o.extras || 0;
  return {
    runs: o.batterRuns + extras,
    batterRuns: o.batterRuns,
    extras,
    extraType: o.extraType,
    wicket: !!o.wicket,
    dismissal: o.dismissal,
    legal: !illegal,
  };
}

export function pickOutcome(rng: () => number = Math.random): Outcome {
  const roll = rng();
  if (roll < 0.28) return { batterRuns: 0 };
  if (roll < 0.58) return { batterRuns: 1 };
  if (roll < 0.70) return { batterRuns: 2 };
  if (roll < 0.72) return { batterRuns: 3 };
  if (roll < 0.82) return { batterRuns: 4 };
  if (roll < 0.86) return { batterRuns: 6 };
  if (roll < 0.90) return { batterRuns: 0, wicket: true, dismissal: 'bowled' };
  if (roll < 0.94) return { batterRuns: 0, extras: 1, extraType: 'wide' };
  if (roll < 0.96) return { batterRuns: rng() < 0.4 ? 1 : 0, extras: 1, extraType: 'no-ball' };
  if (roll < 0.98) return { batterRuns: 0, extras: rng() < 0.5 ? 1 : 4, extraType: 'bye' };
  return { batterRuns: 0, extras: rng() < 0.7 ? 1 : 2, extraType: 'leg-bye' };
}

function shouldRotate(delivery: DescribedDelivery) {
  if (delivery.extraType === 'wide') return delivery.extras % 2 === 1;
  if (delivery.extraType === 'no-ball') return delivery.batterRuns % 2 === 1;
  if (delivery.extraType === 'bye' || delivery.extraType === 'leg-bye') return delivery.extras % 2 === 1;
  return delivery.batterRuns % 2 === 1;
}

export function applyDelivery(state: MatchState, delivery: DescribedDelivery) {
  const over = Math.floor(state.legalBalls / 6) + 1;
  const ballInOver = (state.legalBalls % 6) + 1;
  let striker = state.striker;
  let nonStriker = state.nonStriker;
  let nextBatterIndex = state.nextBatterIndex;
  let wickets = state.wickets;
  let dismissedPlayer: string | undefined;
  const order = battingOrder(state.innings);

  if (delivery.wicket) {
    dismissedPlayer = striker;
    wickets += 1;
    const incoming = order[nextBatterIndex];
    if (incoming) {
      striker = incoming;
      nextBatterIndex += 1;
    }
  }

  if (shouldRotate(delivery)) [striker, nonStriker] = [nonStriker, striker];

  const legalBalls = state.legalBalls + (delivery.legal ? 1 : 0);
  const overCompleted = delivery.legal && ballInOver === 6;
  let bowler = state.bowler;
  if (overCompleted) {
    [striker, nonStriker] = [nonStriker, striker];
    const attack = bowlingAttack(state.innings);
    const next = attack[over % attack.length]!;
    bowler = next === state.bowler ? attack[(over + 1) % attack.length]! : next;
  }

  const extras = { ...state.extras };
  if (delivery.extraType === 'wide') extras.wide += delivery.extras;
  if (delivery.extraType === 'no-ball') extras.noBall += delivery.extras;
  if (delivery.extraType === 'bye') extras.bye += delivery.extras;
  if (delivery.extraType === 'leg-bye') extras.legBye += delivery.extras;

  const inningsEnded = wickets >= 10 || legalBalls >= 120;
  return {
    over,
    ballInOver,
    overCompleted,
    inningsEnded,
    dismissedPlayer,
    next: {
      innings: state.innings,
      legalBalls,
      totalRuns: state.totalRuns + delivery.runs,
      wickets,
      striker,
      nonStriker,
      bowler,
      nextBatterIndex,
      extras,
    } satisfies MatchState,
  };
}

export function resetInnings(innings: number): MatchState {
  const batters = battingOrder(innings);
  const bowlers = bowlingAttack(innings);
  return {
    innings,
    legalBalls: 0,
    totalRuns: 0,
    wickets: 0,
    striker: batters[0]!,
    nonStriker: batters[1]!,
    bowler: bowlers[0]!,
    nextBatterIndex: 2,
    extras: emptyExtras(),
  };
}

export function oversFromLegal(legalBalls: number) {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

export function runRate(totalRuns: number, legalBalls: number) {
  return legalBalls ? +(totalRuns * 6 / legalBalls).toFixed(2) : 0;
}

export function bucketFor(runs: number): '0-5' | '6-10' | '11+' {
  return runs <= 5 ? '0-5' : runs <= 10 ? '6-10' : '11+';
}

export function predictionPoints(predicted: string, actual: string) {
  const rank = ['0-5', '6-10', '11+'];
  const d = Math.abs(rank.indexOf(predicted) - rank.indexOf(actual));
  return d === 0 ? 10 : d === 1 ? 3 : 0;
}

export function scorecardCommentary(ball: { over: number; ballInOver: number; runs: number; wicket?: boolean; extraType?: string }) {
  const where = `${ball.over}.${ball.ballInOver}`;
  if (ball.wicket) return `Wicket at ${where}; a batter is dismissed.`;
  if (ball.extraType) return `${ball.extraType} at ${where}, ${ball.runs} run${ball.runs === 1 ? '' : 's'} recorded.`;
  if (ball.runs === 0) return `Dot ball at ${where}.`;
  if (ball.runs === 4 || ball.runs === 6) return `Boundary at ${where}: ${ball.runs} runs.`;
  return `${ball.runs} run${ball.runs === 1 ? '' : 's'} at ${where}.`;
}

export function localModerationBlocks(text: string) {
  const sample = text.toLowerCase();
  const blocked = [
    /\b(kill yourself|kys)\b/,
    /\b(nigger|faggot|retard)\b/,
    /\b(rape|bomb threat|terrorist attack)\b/,
    /\b(https?:\/\/\S+\.(ru|cn)\/\S+)/,
  ];
  return blocked.some(pattern => pattern.test(sample));
}
