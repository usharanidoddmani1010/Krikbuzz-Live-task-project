import { Router } from 'express';
import { isGeminiConfigured } from '../services/gemini.ts';
import { redisCache } from '../services/redis.ts';
import { cricketSimulator } from '../services/simulator.ts';
import { getSocketCount } from '../socket.ts';
import { dataStore } from '../store/db.ts';

const router = Router();
const startedAt = Date.now();

router.get('/', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'krikbuzz-live',
    uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
    timestamp: new Date().toISOString(),
  });
});

router.get('/ready', (_req, res) => {
  const mode = dataStore.getMode();
  const mongoOk = mode === 'mongodb' ? dataStore.isMongoConnected() : true;
  const note = dataStore.getLastMongoError();

  res.status(mongoOk ? 200 : 503).json({
    ready: mongoOk,
    database: mode === 'mongodb' ? (mongoOk ? 'connected' : 'disconnected') : 'memory-fallback',
    ...(note ? { databaseNote: note } : {}),
    redis: redisCache.isConnected() ? 'connected' : 'disabled',
    gemini: isGeminiConfigured() ? 'configured' : 'fallback',
    activeSimulators: cricketSimulator.getActiveMatchIds(),
    connectedSockets: getSocketCount(),
    timestamp: new Date().toISOString(),
  });
});

export default router;
