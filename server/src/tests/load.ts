import { io, type Socket } from 'socket.io-client';

const url = process.env.LOAD_URL || 'http://localhost:4000';
const api = process.env.LOAD_API_URL || url;
const count = 50;
const state = await fetch(`${api}/api/matches`).then(r => r.json()) as Array<{ _id: string; nextSeq: number }>;
const match = state.find(item => item._id === 'demo');
if (!match) throw new Error('Demo match is missing');
const initialSeq = match.nextSeq - 1;
const sockets: Socket[] = [];
const arrivals = Array.from({ length: count }, () => new Map<number, number>());
const orderErrors = Array(count).fill(0);
const duplicateCounts = Array(count).fill(0);
const last = Array(count).fill(initialSeq);
let connected = 0;
const start = Date.now();
await Promise.all(Array.from({ length: count }, (_, index) => new Promise<void>(resolve => {
  const socket = io(url, { path: '/ws', query: { matchId: 'demo', since: initialSeq }, transports: ['websocket'], timeout: 5000 });
  sockets.push(socket);
  socket.once('connect', () => { connected++; resolve(); });
  socket.once('connect_error', () => resolve());
  socket.on('ball', (event: { seq: number }) => {
    if (event.seq <= last[index]) orderErrors[index]++;
    if (arrivals[index].has(event.seq)) duplicateCounts[index]++;
    else arrivals[index].set(event.seq, Date.now());
    last[index] = Math.max(last[index], event.seq);
  });
})));
const connectedMs = Date.now() - start;
const waitForCount = async (minimum: number, timeoutMs: number) => {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until && arrivals.some(events => events.size < minimum)) await new Promise(resolve => setTimeout(resolve, 100));
};
await waitForCount(2, 9000);
const seqs = [...new Set(arrivals.flatMap(events => [...events.keys()]))].sort((a, b) => a - b);
const fanoutLatency = seqs.map(seq => { const times = arrivals.map(events => events.get(seq)).filter((value): value is number => value !== undefined); return times.length ? Math.max(...times) - Math.min(...times) : Number.POSITIVE_INFINITY; });
const missing = arrivals.reduce((sum, events) => sum + seqs.filter(seq => !events.has(seq)).length, 0);
const delivery = { sequencesObserved: seqs, maxFanoutLatencyMs: fanoutLatency.length ? Math.max(...fanoutLatency) : null, missingClientEvents: missing, duplicateClientEvents: duplicateCounts.reduce((a, b) => a + b, 0), outOfOrderEvents: orderErrors.reduce((a, b) => a + b, 0), clientsWithTwoBalls: arrivals.filter(events => events.size >= 2).length };

const reconnectSince = last[0];
sockets[0]?.close();
await new Promise(resolve => setTimeout(resolve, 2800));
const replayed: number[] = [];
const reconnect = io(url, { path: '/ws', query: { matchId: 'demo', since: reconnectSince }, transports: ['websocket'], timeout: 5000 });
const reconnectResult = await new Promise<{ connected: boolean; seqs: number[] }>(resolve => {
  const timer = setTimeout(() => { reconnect.close(); resolve({ connected: reconnect.connected, seqs: replayed }); }, 6000);
  reconnect.on('connect', () => setTimeout(() => { clearTimeout(timer); reconnect.close(); resolve({ connected: true, seqs: replayed }); }, 1000));
  reconnect.on('ball', event => replayed.push(event.seq));
  reconnect.on('connect_error', () => { clearTimeout(timer); resolve({ connected: false, seqs: replayed }); });
});
for (const socket of sockets.slice(1)) socket.close();
const report = { requested: count, connected, connectionMs: connectedMs, delivery, reconnect: reconnectResult };
console.log(JSON.stringify(report));
if (connected !== count || delivery.clientsWithTwoBalls !== count || delivery.maxFanoutLatencyMs === null || delivery.maxFanoutLatencyMs >= 1000 || missing || delivery.duplicateClientEvents || delivery.outOfOrderEvents || !reconnectResult.connected || !reconnectResult.seqs.length) process.exitCode = 1;
