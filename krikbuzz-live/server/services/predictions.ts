import type { InningsSummaryDTO, MatchDTO, PredictionCategory } from '../../shared/types.ts';
import { logger } from '../logger.ts';
import { dataStore } from '../store/db.ts';

const POINTS_BY_CATEGORY: Record<PredictionCategory, number> = {
  winner: 50,
  total_runs: 75,
  next_wicket: 40,
  player_of_match: 100,
};

export async function resolveNextWicketPredictions(
  matchId: string,
  dismissedBatterName: string,
  bowlerName: string,
  dismissalText: string
): Promise<void> {
  const pending = await dataStore.getPendingPredictions(matchId, 'next_wicket');
  if (pending.length === 0) return;

  for (const pred of pending) {
    const c = pred.choice.toLowerCase();
    const isCorrect =
      dismissedBatterName.toLowerCase().includes(c) ||
      c.includes(dismissedBatterName.toLowerCase()) ||
      dismissalText.toLowerCase().includes(c) ||
      (c.includes('bowled') && dismissalText.toLowerCase().startsWith('b ')) ||
      (c.includes('caught') && dismissalText.toLowerCase().startsWith('c ')) ||
      (c.includes('lbw') && dismissalText.toLowerCase().startsWith('lbw')) ||
      bowlerName.toLowerCase().includes(c);

    const pts = isCorrect ? POINTS_BY_CATEGORY.next_wicket : 0;
    await dataStore.resolvePrediction(pred.id, isCorrect ? 'correct' : 'incorrect', pts);
    await dataStore.incrementUserPredictionStats(pred.userId, {
      points: pts,
      correct: isCorrect ? 1 : 0,
      total: 1,
    });
  }
}

export async function resolveFirstInningsRunsPredictions(
  matchId: string,
  innings1Runs: number
): Promise<void> {
  const pending = await dataStore.getPendingPredictions(matchId, 'total_runs');
  for (const pred of pending) {
    const choice = pred.choice.trim();
    const isCorrect = evaluateTotalRunsChoice(choice, innings1Runs);
    const pts = isCorrect ? POINTS_BY_CATEGORY.total_runs : 0;
    await dataStore.resolvePrediction(pred.id, isCorrect ? 'correct' : 'incorrect', pts);
    await dataStore.incrementUserPredictionStats(pred.userId, {
      points: pts,
      correct: isCorrect ? 1 : 0,
      total: 1,
    });
  }
}

export function evaluateTotalRunsChoice(choice: string, actualRuns: number): boolean {
  const normalized = choice.toLowerCase().replace(/\s+/g, '');
  if (normalized.includes('under140') || normalized === '<140') return actualRuns < 140;
  if (normalized.includes('140-159')) return actualRuns >= 140 && actualRuns <= 159;
  if (normalized.includes('160-179')) return actualRuns >= 160 && actualRuns <= 179;
  if (normalized.includes('180-199')) return actualRuns >= 180 && actualRuns <= 199;
  if (normalized.includes('200+') || normalized.includes('over200')) return actualRuns >= 200;
  const numeric = Number(choice);
  if (Number.isFinite(numeric)) {
    return Math.abs(actualRuns - numeric) <= 10;
  }
  return false;
}

export async function resolveMatchEndPredictions(
  match: MatchDTO,
  innings: InningsSummaryDTO[]
): Promise<void> {
  const winnerName = match.resultText?.includes(match.teamA.name)
    ? match.teamA.name
    : match.resultText?.includes(match.teamB.name)
    ? match.teamB.name
    : 'Tie';

  const pendingWinner = await dataStore.getPendingPredictions(match.id, 'winner');
  for (const pred of pendingWinner) {
    const isCorrect =
      pred.choice.toLowerCase() === winnerName.toLowerCase() ||
      (pred.choice.toLowerCase() === match.teamA.id && winnerName === match.teamA.name) ||
      (pred.choice.toLowerCase() === match.teamB.id && winnerName === match.teamB.name);
    const pts = isCorrect ? POINTS_BY_CATEGORY.winner : 0;
    await dataStore.resolvePrediction(pred.id, isCorrect ? 'correct' : 'incorrect', pts);
    await dataStore.incrementUserPredictionStats(pred.userId, {
      points: pts,
      correct: isCorrect ? 1 : 0,
      total: 1,
    });
  }

  const pom = match.playerOfTheMatch || '';
  const pendingPom = await dataStore.getPendingPredictions(match.id, 'player_of_match');
  for (const pred of pendingPom) {
    const isCorrect = pom.length > 0 && pom.toLowerCase().includes(pred.choice.toLowerCase());
    const pts = isCorrect ? POINTS_BY_CATEGORY.player_of_match : 0;
    await dataStore.resolvePrediction(pred.id, isCorrect ? 'correct' : 'incorrect', pts);
    await dataStore.incrementUserPredictionStats(pred.userId, {
      points: pts,
      correct: isCorrect ? 1 : 0,
      total: 1,
    });
  }

  // Also resolve any remaining total_runs predictions if not resolved after innings 1
  const inn1 = innings.find((i) => i.inningsNumber === 1);
  if (inn1) {
    await resolveFirstInningsRunsPredictions(match.id, inn1.runs);
  }

  logger.info('Resolved end-of-match predictions', { matchId: match.id, winnerName });
}
