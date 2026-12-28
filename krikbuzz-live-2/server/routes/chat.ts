import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { requireAdmin, requireAuth } from '../services/auth.ts';
import { emitChatDeleted, emitChatMessage } from '../socket.ts';
import { dataStore } from '../store/db.ts';

const router = Router();

const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Slow down — you are sending chat messages too quickly.' },
});

const messageSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty.')
    .max(320, 'Message must be 320 characters or fewer.'),
});

const SPAM_PATTERNS = [/(https?:\/\/\S+){2,}/i, /(.)\1{9,}/];

router.get('/:matchId', async (req, res) => {
  const matchId = req.params.matchId;
  const limit = Math.min(Math.max(Number(req.query.limit) || 80, 1), 200);
  const since = Number(req.query.since) || 0;
  const messages = await dataStore.getChatMessages(matchId, limit, since > 0 ? since : undefined);
  res.json({ messages });
});

router.post('/:matchId', requireAuth, chatLimiter, async (req, res) => {
  const matchId = req.params.matchId;
  const parsed = messageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid message.' });
    return;
  }

  const text = parsed.data.message;
  if (SPAM_PATTERNS.some((p) => p.test(text))) {
    res.status(400).json({ error: 'Message blocked by spam protection.' });
    return;
  }

  const stored = await dataStore.getMatch(matchId);
  if (!stored) {
    res.status(404).json({ error: 'Match not found.' });
    return;
  }

  const saved = await dataStore.saveChatMessage({
    matchId,
    userId: req.user!.id,
    userName: req.user!.name,
    userRole: req.user!.role,
    message: text,
  });

  emitChatMessage(matchId, saved);
  res.status(201).json({ message: saved });
});

router.delete('/:matchId/:messageId', requireAdmin, async (req, res) => {
  const { matchId, messageId } = req.params;
  const deleted = await dataStore.deleteChatMessage(messageId);
  if (!deleted) {
    res.status(404).json({ error: 'Message not found.' });
    return;
  }
  emitChatDeleted(matchId, messageId);
  res.json({ ok: true, id: messageId });
});

export default router;
