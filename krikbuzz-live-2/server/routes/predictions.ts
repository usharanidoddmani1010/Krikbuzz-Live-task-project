import { Router } from 'express';
import { z } from 'zod';
import type { PredictionCategory } from '../../shared/types.ts';
import { requireAuth } from '../services/auth.ts';
import { dataStore } from '../store/db.ts';

const router = Router();

const createPredictionSchema = z.object({
  matchId: z.string().trim().min(1).max(60),
  category: z.enum(['winner', 'total_runs', 'next_wicket', 'player_of_match']),
  choice: z.string().trim().min(1, 'Please select a prediction option.').max(100),
});

router.get('/', requireAuth, async (req, res) => {
  const predictions = await dataStore.getPredictionsByUser(req.user!.id);
  res.json({ predictions });
});

router.post('/', requireAuth, async (req, res) => {
  const parsed = createPredictionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid prediction.' });
    return;
  }

  const stored = await dataStore.getMatch(parsed.data.matchId);
  if (!stored) {
    res.status(404).json({ error: 'Match not found.' });
    return;
  }
  if (stored.match.status === 'completed') {
    res.status(400).json({ error: 'Predictions are locked because this match has completed.' });
    return;
  }

  // Prevent locking multiple pending predictions for winner / total_runs / player_of_match on the same match
  const userPreds = await dataStore.getPredictionsByUser(req.user!.id);
  const existingSame = userPreds.find(
    (p) =>
      p.matchId === parsed.data.matchId &&
      p.category === parsed.data.category &&
      p.status === 'pending'
  );
  if (existingSame) {
    res.status(409).json({
      error: `You already have an active pending prediction for ${parsed.data.category.replace('_', ' ')} in this match.`,
    });
    return;
  }

  // Lock winner prediction after 16 overs in 2nd innings
  if (
    parsed.data.category === 'winner' &&
    stored.match.currentInnings === 2 &&
    stored.match.legalBalls >= (stored.match.oversLimit - 4) * 6
  ) {
    res.status(400).json({ error: 'Match winner predictions are locked in the final 4 overs.' });
    return;
  }

  // Lock first innings total_runs prediction once innings 2 starts
  if (parsed.data.category === 'total_runs' && stored.match.currentInnings === 2) {
    res.status(400).json({ error: 'First innings total runs predictions are locked.' });
    return;
  }

  const created = await dataStore.createPrediction({
    userId: req.user!.id,
    userName: req.user!.name,
    matchId: parsed.data.matchId,
    category: parsed.data.category as PredictionCategory,
    choice: parsed.data.choice,
  });

  res.status(201).json({ prediction: created });
});

router.get('/leaderboard', async (req, res) => {
  const range = req.query.range === 'weekly' ? 'weekly' : 'overall';
  const entries = await dataStore.getLeaderboard(range);
  res.json({ range, entries, generatedAt: new Date().toISOString() });
});

export default router;
