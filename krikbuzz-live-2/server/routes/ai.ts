import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { answerCricketQuestion, generateMatchSummary, isGeminiConfigured } from '../services/gemini.ts';
import { dataStore } from '../store/db.ts';

const router = Router();

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many AI requests. Please wait a moment.' },
});

const askSchema = z.object({
  question: z.string().trim().min(2, 'Ask a cricket question.').max(500),
  matchId: z.string().trim().min(1).max(60).optional(),
});

const summarySchema = z.object({
  matchId: z.string().trim().min(1).max(60).optional(),
});

router.post('/ask', aiLimiter, async (req, res) => {
  const parsed = askSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid question.' });
    return;
  }
  const matchId = parsed.data.matchId || 'demo';
  const stored = await dataStore.getMatch(matchId);
  const innings = stored ? await dataStore.getInningsForMatch(matchId) : [];
  const balls = stored ? await dataStore.getBalls(matchId, 18) : [];

  const result = await answerCricketQuestion(
    parsed.data.question,
    stored?.match ?? null,
    innings,
    balls
  );

  res.json({
    ...result,
    geminiConfigured: isGeminiConfigured(),
    matchId,
    timestamp: new Date().toISOString(),
  });
});

router.post('/summary', aiLimiter, async (req, res) => {
  const parsed = summarySchema.safeParse(req.body);
  const matchId = parsed.success && parsed.data.matchId ? parsed.data.matchId : 'demo';

  const stored = await dataStore.getMatch(matchId);
  if (!stored) {
    res.status(404).json({ error: 'Match not found.' });
    return;
  }
  const innings = await dataStore.getInningsForMatch(matchId);
  const balls = await dataStore.getBalls(matchId, 24);

  const result = await generateMatchSummary(stored.match, innings, balls);
  res.json({
    ...result,
    geminiConfigured: isGeminiConfigured(),
    matchId,
    timestamp: new Date().toISOString(),
  });
});

export default router;
