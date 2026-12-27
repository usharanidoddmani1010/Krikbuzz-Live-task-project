import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import { readSnapshot, saveSnapshot, type Snapshot } from './offline';

export const api = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD && typeof window !== 'undefined' ? window.location.origin : 'http://localhost:4000')
).trim().replace(/\/+$/, '');
export type User = { id: string; email: string; name: string; role: 'fan' | 'admin' };
export type Extras = { wide: number; noBall: number; bye: number; legBye: number };
export type Match = Snapshot['match'] & {
  striker?: string; nonStriker?: string; bowler?: string; nextSeq?: number; cycle?: number;
  extras?: Extras; previousInnings?: { runs: number; wickets: number; legalBalls: number } | null; simulatorIntervalMs?: number;
};
export type Ball = Snapshot['balls'][number] & {
  innings?: number; cycle?: number; type?: string; legal?: boolean; commentary?: string;
  commentaryStatus?: 'generated' | 'fallback' | 'unavailable'; striker?: string; bowler?: string; batterRuns?: number; extras?: number;
};
export type Chat = { id: string; name: string; text: string; createdAt: string };
export type Leader = { _id: string; name: string; points: number; correct: number; predicted?: number; rank?: number; accuracy?: number };
export type InningsSummary = { innings: number; text: string; highlights: string[]; status: 'generated' | 'fallback' | 'unavailable' };
export type PredictionRow = { cycle?: number; innings: number; over: number; bucket: string; score: number; scoredAt?: string; createdAt: string };

type LiveValue = {
  match: Match | null;
  balls: Ball[];
  connected: boolean;
  offline: boolean;
  savedAt: string;
  error: string;
  token: string;
  user: User | null;
  leaderboard: Leader[];
  messages: Chat[];
  summary: InningsSummary | null;
  scorecard: any;
  myPredictions: PredictionRow[];
  setError: (value: string) => void;
  login: (user: User, token: string) => void;
  logout: () => void;
  refreshBoard: () => Promise<void>;
  refreshPredictions: () => Promise<void>;
  refreshScorecard: () => Promise<void>;
};

const LiveContext = createContext<LiveValue | null>(null);
export const useLive = () => {
  const value = useContext(LiveContext);
  if (!value) throw new Error('LiveProvider is required');
  return value;
};

export function LiveProvider({ children }: { children: ReactNode }) {
  const [match, setMatch] = useState<Match | null>(null);
  const [balls, setBalls] = useState<Ball[]>([]);
  const [connected, setConnected] = useState(false);
  const [offline, setOffline] = useState(!navigator.onLine);
  const [savedAt, setSavedAt] = useState('');
  const [error, setError] = useState('');
  const [token, setToken] = useState(() => localStorage.getItem('krikbuzz-token')?.trim() || '');
  const [user, setUser] = useState<User | null>(() => {
    const storedToken = localStorage.getItem('krikbuzz-token')?.trim();
    if (!storedToken) {
      localStorage.removeItem('krikbuzz-user');
      return null;
    }
    try {
      const raw = localStorage.getItem('krikbuzz-user');
      return raw ? JSON.parse(raw) as User : null;
    } catch {
      localStorage.removeItem('krikbuzz-user');
      return null;
    }
  });
  const [leaderboard, setLeaderboard] = useState<Leader[]>([]);
  const [messages, setMessages] = useState<Chat[]>([]);
  const [summary, setSummary] = useState<InningsSummary | null>(null);
  const [scorecard, setScorecard] = useState<any>(null);
  const [myPredictions, setMyPredictions] = useState<PredictionRow[]>([]);
  const lastSeq = useRef(0);
  const recovering = useRef(false);
  const matchRef = useRef<Match | null>(null);
  const socketRef = useRef<Socket | undefined>(undefined);

  const mergeBall = useCallback((ball: Ball) => {
    if (!ball || typeof ball.seq !== 'number') return;
    setBalls(prev => prev.some(x => x.seq === ball.seq) ? prev : [...prev, ball].sort((a, b) => a.seq - b.seq).slice(-120));
    lastSeq.current = Math.max(lastSeq.current, ball.seq);
  }, []);

  const recover = useCallback(async (targetSeq?: number) => {
    const activeMatch = matchRef.current;
    if (!activeMatch || recovering.current) return;
    recovering.current = true;
    try {
      let cursor = lastSeq.current;
      while (!targetSeq || cursor < targetSeq) {
        const response = await fetch(`${api}/api/matches/${activeMatch._id}/balls?since=${cursor}&limit=500`);
        if (!response.ok) break;
        const data: { balls: Ball[] } = await response.json();
        if (!data.balls.length) break;
        for (const ball of data.balls) {
          if (ball.seq > lastSeq.current) mergeBall(ball);
          cursor = Math.max(cursor, ball.seq);
        }
        if (data.balls.length < 500) break;
      }
    } catch { setOffline(true); }
    finally { recovering.current = false; }
  }, [mergeBall]);

  const refreshBoard = useCallback(async () => {
    const id = matchRef.current?._id;
    if (!id) return;
    const response = await fetch(`${api}/api/matches/${id}/leaderboard`);
    if (response.ok) setLeaderboard(await response.json());
  }, []);

  const login = useCallback((nextUser: User, nextToken: string) => {
    const cleanToken = nextToken.trim();
    localStorage.setItem('krikbuzz-token', cleanToken);
    localStorage.setItem('krikbuzz-user', JSON.stringify(nextUser));
    setToken(cleanToken);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('krikbuzz-token');
    localStorage.removeItem('krikbuzz-user');
    setToken('');
    setUser(null);
    setMyPredictions([]);
  }, []);

  const refreshPredictions = useCallback(async () => {
    const id = matchRef.current?._id;
    const stored = localStorage.getItem('krikbuzz-token')?.trim();
    if (!id || !stored) return;
    const response = await fetch(`${api}/api/matches/${id}/predictions/me`, { headers: { Authorization: `Bearer ${stored}` } });
    if (response.status === 401) {
      logout();
      return;
    }
    if (response.ok) {
      const data = await response.json();
      setMyPredictions(data.predictions || []);
    }
  }, [logout]);

  const refreshScorecard = useCallback(async () => {
    const id = matchRef.current?._id;
    if (!id) return;
    const response = await fetch(`${api}/api/matches/${id}/scorecard`);
    if (response.ok) setScorecard(await response.json());
  }, []);

  useEffect(() => {
    if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    const onOnline = () => { setOffline(false); void recover(); };
    const onOffline = () => setOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => { window.removeEventListener('online', onOnline); window.removeEventListener('offline', onOffline); };
  }, [recover]);

  useEffect(() => {
    let active = true;
    fetch(`${api}/api/matches`).then(r => {
      if (!r.ok) throw new Error('Backend unavailable. Start the server and MongoDB.');
      return r.json();
    }).then(async (matches: Match[]) => {
      if (!active) return;
      const current = matches.find(x => x._id === 'demo') || matches[0];
      if (!current) return;
      matchRef.current = current;
      setMatch(current);
      lastSeq.current = Math.max(0, Number(current.nextSeq || 1) - 1);
      socketRef.current = io(api, { path: '/ws', query: { matchId: current._id, since: lastSeq.current } });
      const socket = socketRef.current;
      socket.on('connect', () => { setConnected(true); setOffline(false); void recover(); });
      socket.on('disconnect', () => setConnected(false));
      socket.io.on('reconnect_attempt', () => { socket.io.opts.query = { matchId: current._id, since: lastSeq.current }; });
      socket.on('ball', (ball: Ball) => {
        if (ball.seq > lastSeq.current + 1) void recover(ball.seq).then(() => { if (ball.seq > lastSeq.current) mergeBall(ball); });
        else mergeBall(ball);
      });
      socket.on('score', (score: Partial<Match>) => setMatch(previous => {
        if (!previous) return previous;
        const updated = { ...previous, ...score };
        matchRef.current = updated;
        return updated;
      }));
      socket.on('match:next', (next: { cycle: number }) => setMatch(previous => {
        if (!previous) return previous;
        const updated = { ...previous, cycle: next.cycle, status: 'live', innings: 1, totalRuns: 0, wickets: 0, legalBalls: 0, previousInnings: null };
        matchRef.current = updated;
        return updated;
      }));
      socket.on('innings:complete', (payload: { previousInnings?: Match['previousInnings'] }) => setMatch(previous => {
        if (!previous) return previous;
        const updated = { ...previous, innings: 2, totalRuns: 0, wickets: 0, legalBalls: 0, previousInnings: payload.previousInnings || previous.previousInnings };
        matchRef.current = updated;
        return updated;
      }));
      socket.on('match:complete', () => setMatch(previous => {
        if (!previous) return previous;
        const updated = { ...previous, status: 'complete' };
        matchRef.current = updated;
        return updated;
      }));
      socket.on('chat', (message: Chat) => setMessages(prev => prev.some(m => m.id === message.id) ? prev : [...prev.slice(-49), message]));
      socket.on('commentary', (item: { seq: number; text: string; status: Ball['commentaryStatus'] }) =>
        setBalls(prev => prev.map(b => b.seq === item.seq ? { ...b, commentary: item.text, commentaryStatus: item.status } : b)));
      socket.on('leaderboard:update', () => { void refreshBoard(); void refreshPredictions(); });
      socket.on('innings:summary', (item: InningsSummary) => setSummary(item));
      const replay = await fetch(`${api}/api/matches/${current._id}/balls?since=${Math.max(0, lastSeq.current - 80)}&limit=100`);
      if (replay.ok) {
        const data = await replay.json() as { balls: Ball[] };
        setBalls(data.balls.filter((ball, index, all) => all.findIndex(item => item.seq === ball.seq) === index).sort((a, b) => a.seq - b.seq).slice(-120));
        lastSeq.current = Math.max(lastSeq.current, ...data.balls.map(b => b.seq), 0);
      }
      const history = await fetch(`${api}/api/matches/${current._id}/chat`);
      if (history.ok) { const data = await history.json() as { messages: Chat[] }; setMessages(data.messages); }
      await refreshBoard();
      await refreshScorecard();
      const summaryInnings = current.status === 'complete' ? current.innings : Math.max(1, current.innings - 1);
      const summaryResponse = await fetch(`${api}/api/matches/${current._id}/summary/${summaryInnings}`);
      if (summaryResponse.ok) setSummary(await summaryResponse.json());
    }).catch(async e => {
      const cached = await readSnapshot();
      if (active && cached) {
        matchRef.current = cached.match;
        setMatch(cached.match);
        setBalls(cached.balls);
        lastSeq.current = cached.balls.at(-1)?.seq || 0;
        setSavedAt(cached.savedAt);
        setOffline(true);
      }
      if (active) setError(e instanceof Error ? e.message : 'Unable to load match');
    });
    return () => { active = false; socketRef.current?.disconnect(); };
  }, [mergeBall, recover, refreshBoard, refreshPredictions, refreshScorecard]);

  useEffect(() => {
    if (!match || offline || !navigator.onLine) return;
    const snapshot: Snapshot = { match, balls: balls.slice(-80), savedAt: new Date().toISOString() };
    void saveSnapshot(snapshot);
    setSavedAt(snapshot.savedAt);
  }, [match, balls, offline]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    fetch(`${api}/api/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async response => {
        if (!active) return;
        if (response.status === 401) {
          logout();
          return;
        }
        if (!response.ok) return;
        const data = await response.json() as { user?: User };
        if (active && data.user) {
          localStorage.setItem('krikbuzz-user', JSON.stringify(data.user));
          setUser(data.user);
        }
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [token, logout]);

  useEffect(() => { void refreshPredictions(); }, [token, refreshPredictions]);
  useEffect(() => { void refreshScorecard(); }, [match?.legalBalls, match?.wickets, match?.innings, refreshScorecard]);

  const value = useMemo<LiveValue>(() => ({
    match, balls, connected, offline, savedAt, error, token, user, leaderboard, messages, summary, scorecard, myPredictions,
    setError, login, logout, refreshBoard, refreshPredictions, refreshScorecard,
  }), [match, balls, connected, offline, savedAt, error, token, user, leaderboard, messages, summary, scorecard, myPredictions, login, logout, refreshBoard, refreshPredictions, refreshScorecard]);

  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

export function oversOf(match: Match | null) {
  if (!match) return '0.0';
  return `${Math.floor(match.legalBalls / 6)}.${match.legalBalls % 6}`;
}

export function runRateOf(match: Match | null) {
  if (!match?.legalBalls) return '—';
  return (match.totalRuns * 6 / match.legalBalls).toFixed(2);
}
