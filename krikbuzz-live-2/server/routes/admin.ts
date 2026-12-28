import { Router } from 'express';
import { requireAdmin } from '../services/auth.ts';
import { isGeminiConfigured } from '../services/gemini.ts';
import { redisCache } from '../services/redis.ts';
import { cricketSimulator } from '../services/simulator.ts';
import { getSocketCount } from '../socket.ts';
import { dataStore } from '../store/db.ts';

const router = Router();
const bootTime = Date.now();

router.use(requireAdmin);

router.get('/stats', async (_req, res) => {
  const [users, matches, ballsCount, predictionsCount, chatMessagesCount] = await Promise.all([
    dataStore.listUsers(),
    dataStore.listMatches(),
    dataStore.countBalls(),
    dataStore.countPredictions(),
    dataStore.countChatMessages(),
  ]);

  res.json({
    usersCount: users.length,
    matchesCount: matches.length,
    ballsCount,
    predictionsCount,
    chatMessagesCount,
    activeSimulators: cricketSimulator.getActiveMatchIds(),
    connectedSockets: getSocketCount(),
    storageMode: dataStore.getMode(),
    redisStatus: redisCache.isConnected() ? 'connected' : 'disabled',
    geminiStatus: isGeminiConfigured() ? 'configured' : 'fallback',
    uptimeSeconds: Math.floor((Date.now() - bootTime) / 1000),
    users,
    matches: matches.map((m) => ({
      ...m,
      simulatorActive: cricketSimulator.isRunning(m.id),
    })),
  });
});

router.post('/matches/:id/start', async (req, res) => {
  const ok = await cricketSimulator.start(req.params.id);
  if (!ok) {
    res.status(400).json({ error: 'Unable to start match simulator (check match ID or completion status).' });
    return;
  }
  await redisCache.del(`scorecard:${req.params.id}`);
  res.json({ ok: true, matchId: req.params.id, status: 'live' });
});

router.post('/matches/:id/pause', async (req, res) => {
  const ok = await cricketSimulator.pause(req.params.id);
  if (!ok) {
    res.status(404).json({ error: 'Match not found.' });
    return;
  }
  await redisCache.del(`scorecard:${req.params.id}`);
  res.json({ ok: true, matchId: req.params.id, status: 'paused' });
});

router.post('/matches/:id/resume', async (req, res) => {
  const ok = await cricketSimulator.start(req.params.id);
  if (!ok) {
    res.status(400).json({ error: 'Unable to resume match simulator.' });
    return;
  }
  await redisCache.del(`scorecard:${req.params.id}`);
  res.json({ ok: true, matchId: req.params.id, status: 'live' });
});

router.post('/matches/:id/stop', async (req, res) => {
  const ok = await cricketSimulator.stop(req.params.id);
  if (!ok) {
    res.status(404).json({ error: 'Match not found.' });
    return;
  }
  await redisCache.del(`scorecard:${req.params.id}`);
  res.json({ ok: true, matchId: req.params.id, status: 'paused' });
});

router.post('/matches/:id/reset', async (req, res) => {
  const ok = await cricketSimulator.resetAndStart(req.params.id);
  if (!ok) {
    res.status(404).json({ error: 'Match not found.' });
    return;
  }
  await redisCache.del(`scorecard:${req.params.id}`);
  res.json({ ok: true, matchId: req.params.id, status: 'live', reset: true });
});

export default router;
