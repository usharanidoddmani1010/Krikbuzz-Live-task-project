import { Router } from 'express';
import { redisCache } from '../services/redis.ts';
import { cricketSimulator } from '../services/simulator.ts';
import { dataStore } from '../store/db.ts';

const router = Router();

router.get('/', async (_req, res) => {
  const matches = await dataStore.listMatches();
  const hydrated = matches.map((m) => ({
    ...m,
    simulatorActive: cricketSimulator.isRunning(m.id),
  }));
  res.json({ matches: hydrated, serverTimestamp: Date.now() });
});

router.get('/:id', async (req, res) => {
  const matchId = req.params.id;
  const stored = await dataStore.getMatch(matchId);
  if (!stored) {
    res.status(404).json({ error: `Match "${matchId}" not found.` });
    return;
  }
  res.json({
    match: {
      ...stored.match,
      simulatorActive: cricketSimulator.isRunning(matchId),
    },
    squads: stored.squads,
    serverTimestamp: Date.now(),
  });
});

router.get('/:id/scorecard', async (req, res) => {
  const matchId = req.params.id;
  const cacheKey = `scorecard:${matchId}`;
  const cached = await redisCache.getJson<Record<string, unknown>>(cacheKey);
  if (cached) {
    res.json({ ...cached, cached: true });
    return;
  }

  const stored = await dataStore.getMatch(matchId);
  if (!stored) {
    res.status(404).json({ error: `Match "${matchId}" not found.` });
    return;
  }
  const innings = await dataStore.getInningsForMatch(matchId);
  const payload = {
    match: {
      ...stored.match,
      simulatorActive: cricketSimulator.isRunning(matchId),
    },
    innings,
    squads: stored.squads,
    serverTimestamp: Date.now(),
  };

  await redisCache.setJson(cacheKey, payload, 2);
  res.json(payload);
});

router.get('/:id/balls', async (req, res) => {
  const matchId = req.params.id;
  const limit = Math.min(Math.max(Number(req.query.limit) || 60, 1), 200);
  const since = Number(req.query.since) || 0;
  const balls = await dataStore.getBalls(matchId, limit, since > 0 ? since : undefined);
  res.json({ balls, serverTimestamp: Date.now() });
});

router.get('/:id/commentary', async (req, res) => {
  const matchId = req.params.id;
  const limit = Math.min(Math.max(Number(req.query.limit) || 60, 1), 200);
  const since = Number(req.query.since) || 0;
  const commentary = await dataStore.getCommentary(matchId, limit, since > 0 ? since : undefined);
  res.json({ commentary, serverTimestamp: Date.now() });
});

export default router;
