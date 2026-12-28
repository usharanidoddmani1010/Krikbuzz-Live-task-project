import type { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import type { BallDTO, ChatMessageDTO, CommentaryDTO, InningsSummaryDTO, MatchDTO } from '../shared/types.ts';
import { logger } from './logger.ts';
import { cricketSimulator } from './services/simulator.ts';
import { dataStore } from './store/db.ts';

let ioInstance: SocketIOServer | null = null;

export function getSocketCount(): number {
  return ioInstance?.engine?.clientsCount ?? 0;
}

export function emitChatMessage(matchId: string, msg: ChatMessageDTO): void {
  ioInstance?.to(`match:${matchId}`).emit('chat:message', msg);
}

export function emitChatDeleted(matchId: string, messageId: string): void {
  ioInstance?.to(`match:${matchId}`).emit('chat:deleted', { id: messageId, matchId });
}

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    path: '/ws',
    transports: ['websocket', 'polling'],
    cors: {
      origin: true,
      credentials: true,
    },
    pingInterval: 20000,
    pingTimeout: 10000,
  });

  ioInstance = io;

  cricketSimulator.registerHooks({
    onBall(matchId: string, ball: BallDTO) {
      io.to(`match:${matchId}`).emit('ball:new', ball);
    },
    onCommentary(matchId: string, commentary: CommentaryDTO) {
      io.to(`match:${matchId}`).emit('commentary:new', commentary);
    },
    onScorecard(matchId: string, match: MatchDTO, innings: InningsSummaryDTO[]) {
      io.to(`match:${matchId}`).emit('scorecard:update', {
        match,
        innings,
        serverTimestamp: Date.now(),
      });
    },
    onStatus(matchId: string, status: MatchDTO['status'], resultText: string | null) {
      io.to(`match:${matchId}`).emit('match:status', {
        matchId,
        status,
        resultText,
        serverTimestamp: Date.now(),
      });
    },
  });

  io.on('connection', async (socket) => {
    const queryMatchId =
      typeof socket.handshake.query.matchId === 'string' && socket.handshake.query.matchId.trim()
        ? socket.handshake.query.matchId.trim()
        : 'demo';
    const sinceRaw = Number(socket.handshake.query.since);
    const since = Number.isFinite(sinceRaw) && sinceRaw > 0 ? sinceRaw : 0;

    await socket.join(`match:${queryMatchId}`);
    logger.info('Socket connected', { id: socket.id, matchId: queryMatchId, since });

    // Deliver fresh authoritative snapshot + missed-event recovery
    try {
      const stored = await dataStore.getMatch(queryMatchId);
      if (stored) {
        const innings = await dataStore.getInningsForMatch(queryMatchId);
        const recentBalls = await dataStore.getBalls(queryMatchId, 30);
        const recentCommentary = await dataStore.getCommentary(queryMatchId, 40);

        socket.emit('match:snapshot', {
          match: stored.match,
          innings,
          squads: stored.squads,
          balls: recentBalls,
          commentary: recentCommentary,
          serverTimestamp: Date.now(),
        });

        if (since > 0) {
          const [missedBalls, missedCommentary, missedChat] = await Promise.all([
            dataStore.getBalls(queryMatchId, 100, since),
            dataStore.getCommentary(queryMatchId, 100, since),
            dataStore.getChatMessages(queryMatchId, 60, since),
          ]);
          if (missedBalls.length || missedCommentary.length || missedChat.length) {
            socket.emit('match:recovery', {
              matchId: queryMatchId,
              since,
              balls: missedBalls.reverse(),
              commentary: missedCommentary.reverse(),
              chat: missedChat,
              serverTimestamp: Date.now(),
            });
          }
        }
      }
    } catch (err) {
      logger.warn('Failed to send socket initial snapshot', {
        error: err instanceof Error ? err.message : String(err),
      });
    }

    socket.on('match:join', async (payload: { matchId?: string; since?: number }) => {
      const nextId = typeof payload?.matchId === 'string' && payload.matchId.trim() ? payload.matchId.trim() : 'demo';
      const nextSince = Number(payload?.since) > 0 ? Number(payload?.since) : 0;
      await socket.join(`match:${nextId}`);
      const stored = await dataStore.getMatch(nextId);
      if (stored) {
        const innings = await dataStore.getInningsForMatch(nextId);
        const [balls, commentary] = await Promise.all([
          dataStore.getBalls(nextId, 30),
          dataStore.getCommentary(nextId, 40),
        ]);
        socket.emit('match:snapshot', {
          match: stored.match,
          innings,
          squads: stored.squads,
          balls,
          commentary,
          serverTimestamp: Date.now(),
        });
        if (nextSince > 0) {
          const [missedBalls, missedCommentary, missedChat] = await Promise.all([
            dataStore.getBalls(nextId, 100, nextSince),
            dataStore.getCommentary(nextId, 100, nextSince),
            dataStore.getChatMessages(nextId, 60, nextSince),
          ]);
          if (missedBalls.length || missedCommentary.length || missedChat.length) {
            socket.emit('match:recovery', {
              matchId: nextId,
              since: nextSince,
              balls: missedBalls.reverse(),
              commentary: missedCommentary.reverse(),
              chat: missedChat,
              serverTimestamp: Date.now(),
            });
          }
        }
      }
    });

    socket.on('disconnect', () => {
      logger.info('Socket disconnected', { id: socket.id });
    });
  });

  return io;
}
