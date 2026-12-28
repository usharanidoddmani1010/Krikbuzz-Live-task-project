import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  BallDTO,
  ChatMessageDTO,
  CommentaryDTO,
  ConnectionState,
  InningsSummaryDTO,
  MatchDTO,
  PlayerDefinition,
} from '../../shared/types.ts';
import { apiRequest } from '../lib/api.ts';
import { loadCachedScorecard, saveCachedScorecard, useOnlineStatus } from '../lib/pwa.ts';

interface LiveMatchContextValue {
  matchId: string;
  setMatchId: (id: string) => void;
  match: MatchDTO | null;
  innings: InningsSummaryDTO[];
  squads: { teamA: PlayerDefinition[]; teamB: PlayerDefinition[] } | null;
  balls: BallDTO[];
  commentary: CommentaryDTO[];
  chatMessages: ChatMessageDTO[];
  connectionState: ConnectionState;
  lastSavedAt: string | null;
  usingCachedData: boolean;
  loading: boolean;
  error: string | null;
  reconnectNow: () => void;
  appendChatMessage: (msg: ChatMessageDTO) => void;
  removeChatMessage: (id: string) => void;
}

const LiveMatchContext = createContext<LiveMatchContextValue | null>(null);

export function LiveMatchProvider({ children }: { children: ReactNode }) {
  const isOnline = useOnlineStatus();
  const [matchId, setMatchIdState] = useState('demo');
  const [match, setMatch] = useState<MatchDTO | null>(null);
  const [innings, setInnings] = useState<InningsSummaryDTO[]>([]);
  const [squads, setSquads] = useState<{ teamA: PlayerDefinition[]; teamB: PlayerDefinition[] } | null>(null);
  const [balls, setBalls] = useState<BallDTO[]>([]);
  const [commentary, setCommentary] = useState<CommentaryDTO[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessageDTO[]>([]);
  const [connectionState, setConnectionState] = useState<ConnectionState>('CONNECTING');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [usingCachedData, setUsingCachedData] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reconnectTick, setReconnectTick] = useState(0);

  const socketRef = useRef<Socket | null>(null);
  const seenEventIdsRef = useRef<Set<string>>(new Set());
  const lastEventTsRef = useRef<number>(0);

  const setMatchId = useCallback((id: string) => {
    const clean = id.trim() || 'demo';
    setMatchIdState(clean);
  }, []);

  const mergeBalls = useCallback((incoming: BallDTO[], replace = false) => {
    setBalls((prev) => {
      const base = replace ? [] : prev;
      const seen = new Set(base.map((b) => b.eventId));
      const added: BallDTO[] = [];
      for (const item of incoming) {
        if (!seen.has(item.eventId)) {
          seen.add(item.eventId);
          seenEventIdsRef.current.add(item.eventId);
          added.push(item);
          if (item.timestamp > lastEventTsRef.current) lastEventTsRef.current = item.timestamp;
        }
      }
      if (added.length === 0 && !replace) return prev;
      return [...added, ...base].sort((a, b) => b.seq - a.seq).slice(0, 120);
    });
  }, []);

  const mergeCommentary = useCallback((incoming: CommentaryDTO[], replace = false) => {
    setCommentary((prev) => {
      const base = replace ? [] : prev;
      const seen = new Set(base.map((c) => c.eventId));
      const added: CommentaryDTO[] = [];
      for (const item of incoming) {
        if (!seen.has(item.eventId)) {
          seen.add(item.eventId);
          seenEventIdsRef.current.add(item.eventId);
          added.push(item);
          if (item.timestamp > lastEventTsRef.current) lastEventTsRef.current = item.timestamp;
        }
      }
      if (added.length === 0 && !replace) return prev;
      return [...added, ...base].sort((a, b) => b.timestamp - a.timestamp).slice(0, 150);
    });
  }, []);

  const appendChatMessage = useCallback((msg: ChatMessageDTO) => {
    setChatMessages((prev) => {
      if (prev.some((m) => m.eventId === msg.eventId || m.id === msg.id)) return prev;
      return [...prev, msg].slice(-120);
    });
  }, []);

  const removeChatMessage = useCallback((id: string) => {
    setChatMessages((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const reconnectNow = useCallback(() => {
    setReconnectTick((n) => n + 1);
  }, []);

  // Persist snapshot for offline reading (never labeled LIVE while offline)
  useEffect(() => {
    if (match && !usingCachedData) {
      saveCachedScorecard(match.id, {
        match,
        innings,
        squads: squads ?? undefined,
        balls: balls.slice(0, 40),
        commentary: commentary.slice(0, 40),
      });
      setLastSavedAt(new Date().toISOString());
    }
  }, [match, innings, squads, balls, commentary, usingCachedData]);

  // Manage online/offline state explicitly
  useEffect(() => {
    if (!isOnline) {
      setConnectionState('OFFLINE');
      const cached = loadCachedScorecard(matchId);
      if (cached) {
        setMatch(cached.match);
        setInnings(cached.innings);
        if (cached.squads) setSquads(cached.squads);
        setBalls(cached.balls);
        setCommentary(cached.commentary);
        setLastSavedAt(cached.savedAt);
        setUsingCachedData(true);
      }
    }
  }, [isOnline, matchId]);

  useEffect(() => {
    let active = true;
    seenEventIdsRef.current.clear();
    lastEventTsRef.current = 0;

    // Fetch initial REST state + chat history while socket connects
    async function bootstrap() {
      setLoading(true);
      setError(null);
      setConnectionState(isOnline ? 'CONNECTING' : 'OFFLINE');

      if (!isOnline) {
        const cached = loadCachedScorecard(matchId);
        if (cached && active) {
          setMatch(cached.match);
          setInnings(cached.innings);
          if (cached.squads) setSquads(cached.squads);
          setBalls(cached.balls);
          setCommentary(cached.commentary);
          setLastSavedAt(cached.savedAt);
          setUsingCachedData(true);
        }
        if (active) setLoading(false);
        return;
      }

      try {
        const [scRes, ballsRes, comRes, chatRes] = await Promise.all([
          apiRequest<{
            match: MatchDTO;
            innings: InningsSummaryDTO[];
            squads: { teamA: PlayerDefinition[]; teamB: PlayerDefinition[] };
          }>(`/api/matches/${encodeURIComponent(matchId)}/scorecard`),
          apiRequest<{ balls: BallDTO[] }>(`/api/matches/${encodeURIComponent(matchId)}/balls?limit=40`),
          apiRequest<{ commentary: CommentaryDTO[] }>(`/api/matches/${encodeURIComponent(matchId)}/commentary?limit=50`),
          apiRequest<{ messages: ChatMessageDTO[] }>(`/api/chat/${encodeURIComponent(matchId)}?limit=80`),
        ]);

        if (!active) return;
        setMatch(scRes.match);
        setInnings(scRes.innings);
        setSquads(scRes.squads);
        mergeBalls(ballsRes.balls, true);
        mergeCommentary(comRes.commentary, true);
        setChatMessages(chatRes.messages);
        setUsingCachedData(false);
        if (scRes.match.status === 'completed') {
          setConnectionState('COMPLETED');
        } else if (scRes.match.status === 'paused') {
          setConnectionState('PAUSED');
        }
      } catch (err) {
        if (!active) return;
        const cached = loadCachedScorecard(matchId);
        if (cached) {
          setMatch(cached.match);
          setInnings(cached.innings);
          if (cached.squads) setSquads(cached.squads);
          setBalls(cached.balls);
          setCommentary(cached.commentary);
          setLastSavedAt(cached.savedAt);
          setUsingCachedData(true);
        }
        setError(err instanceof Error ? err.message : 'Unable to reach live match server.');
        setConnectionState('OFFLINE');
      } finally {
        if (active) setLoading(false);
      }
    }

    void bootstrap();

    if (!isOnline) {
      return () => {
        active = false;
      };
    }

    // Same-origin Socket.IO connection on /ws?matchId=...&since=...
    const socket = io({
      path: '/ws',
      query: {
        matchId,
        since: String(lastEventTsRef.current || 0),
      },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1200,
      reconnectionDelayMax: 6000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      if (!active) return;
      socket.emit('match:join', { matchId, since: lastEventTsRef.current || 0 });
    });

    socket.io.on('reconnect_attempt', () => {
      if (!active) return;
      setConnectionState('RECONNECTING');
    });

    socket.on('disconnect', () => {
      if (!active) return;
      setConnectionState((prev) => (prev === 'COMPLETED' ? 'COMPLETED' : isOnline ? 'RECONNECTING' : 'OFFLINE'));
    });

    socket.on('connect_error', () => {
      if (!active) return;
      setConnectionState(isOnline ? 'RECONNECTING' : 'OFFLINE');
    });

    socket.on('match:snapshot', (payload: {
      match: MatchDTO;
      innings: InningsSummaryDTO[];
      squads: { teamA: PlayerDefinition[]; teamB: PlayerDefinition[] };
      balls: BallDTO[];
      commentary: CommentaryDTO[];
    }) => {
      if (!active) return;
      setMatch(payload.match);
      setInnings(payload.innings);
      setSquads(payload.squads);
      mergeBalls(payload.balls);
      mergeCommentary(payload.commentary);
      setUsingCachedData(false);
      setError(null);

      // Only show LIVE after confirmed socket connection + fresh server snapshot
      if (payload.match.status === 'completed') setConnectionState('COMPLETED');
      else if (payload.match.status === 'paused') setConnectionState('PAUSED');
      else setConnectionState('LIVE');
    });

    socket.on('match:recovery', (payload: {
      balls: BallDTO[];
      commentary: CommentaryDTO[];
      chat: ChatMessageDTO[];
    }) => {
      if (!active) return;
      if (payload.balls?.length) mergeBalls(payload.balls);
      if (payload.commentary?.length) mergeCommentary(payload.commentary);
      if (payload.chat?.length) {
        payload.chat.forEach((m) => appendChatMessage(m));
      }
    });

    socket.on('ball:new', (ball: BallDTO) => {
      if (!active || ball.matchId !== matchId) return;
      if (seenEventIdsRef.current.has(ball.eventId)) return;
      mergeBalls([ball]);
      setUsingCachedData(false);
      setConnectionState('LIVE');
    });

    socket.on('commentary:new', (entry: CommentaryDTO) => {
      if (!active || entry.matchId !== matchId) return;
      if (seenEventIdsRef.current.has(entry.eventId)) return;
      mergeCommentary([entry]);
    });

    socket.on('scorecard:update', (payload: { match: MatchDTO; innings: InningsSummaryDTO[] }) => {
      if (!active || payload.match.id !== matchId) return;
      setMatch(payload.match);
      setInnings(payload.innings);
      setUsingCachedData(false);
      if (payload.match.status === 'completed') setConnectionState('COMPLETED');
      else if (payload.match.status === 'paused') setConnectionState('PAUSED');
      else setConnectionState('LIVE');
    });

    socket.on('match:status', (payload: { matchId: string; status: MatchDTO['status']; resultText: string | null }) => {
      if (!active || payload.matchId !== matchId) return;
      setMatch((prev) =>
        prev ? { ...prev, status: payload.status, resultText: payload.resultText, simulatorActive: payload.status === 'live' } : prev
      );
      if (payload.status === 'completed') setConnectionState('COMPLETED');
      else if (payload.status === 'paused') setConnectionState('PAUSED');
      else if (payload.status === 'live') setConnectionState('LIVE');
    });

    socket.on('chat:message', (msg: ChatMessageDTO) => {
      if (!active || msg.matchId !== matchId) return;
      appendChatMessage(msg);
    });

    socket.on('chat:deleted', (payload: { id: string; matchId: string }) => {
      if (!active || payload.matchId !== matchId) return;
      removeChatMessage(payload.id);
    });

    return () => {
      active = false;
      socket.disconnect();
      socketRef.current = null;
    };
  }, [matchId, isOnline, reconnectTick, mergeBalls, mergeCommentary, appendChatMessage, removeChatMessage]);

  return (
    <LiveMatchContext.Provider
      value={{
        matchId,
        setMatchId,
        match,
        innings,
        squads,
        balls,
        commentary,
        chatMessages,
        connectionState,
        lastSavedAt,
        usingCachedData,
        loading,
        error,
        reconnectNow,
        appendChatMessage,
        removeChatMessage,
      }}
    >
      {children}
    </LiveMatchContext.Provider>
  );
}

export function useLiveMatch(): LiveMatchContextValue {
  const ctx = useContext(LiveMatchContext);
  if (!ctx) throw new Error('useLiveMatch must be used inside LiveMatchProvider');
  return ctx;
}
