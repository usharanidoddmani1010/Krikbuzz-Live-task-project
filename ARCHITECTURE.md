# Architecture

```mermaid
flowchart LR
  Browser[React / Vite PWA] -->|HTTP JSON| API[Express API]
  Browser <-->|Socket.IO /ws| Hub[Match rooms]
  API --> Mongo[(MongoDB authoritative store)]
  Sim[Persistent demo simulator] --> Mongo
  Sim --> Hub
  API --> Gemini[Gemini provider]
  Hub <--> Redis[(Adapter / lease / shared chat limits)]
  Browser --> IDB[(IndexedDB public scorecard)]
  Browser --> SW[Service worker / push]
  SW --> Browser
```

## Backend and data

Mongoose schemas are in `server/src/models/index.ts`. Unique indexes protect email, ball sequence, prediction key and commentary key. Ball sequence numbers are integers, persistent and increasing within the demo match. MongoDB is authoritative; Redis is only coordination and transport.

The timer in `server/src/index.ts` writes each ball before broadcasting. It updates score totals, legal-ball count, striker, non-striker and bowler. `server/src/services/cricket.ts` handles delivery legality and prediction buckets/points. The Redis lease elects a simulator instance when Redis is configured; local single-process mode runs without Redis.

## WebSocket replay and Redis

The client connects at `/ws` with a match ID and its latest sequence. The server joins the match room and queries persisted balls after that sequence in ascending order. Local events are buffered during replay. The client deduplicates and requests HTTP replay if it sees a gap. Redis adapter delivers room events across instances. The expanded 50-client smoke test records event spread, gaps, duplicates, order and reconnect replay; see `BUILD_STATUS.md` for measured output.

## Predictions and chat

Prediction uniqueness is enforced by `(matchId, innings, over, userId)`. The API locks a target when any delivery begins that over. Completed-over aggregation calculates buckets, then `predictionPoints` awards 10, 3 or 0. An atomic `scoredAt` update prevents duplicate awards. Chat requires a JWT, applies a 5-per-10-second limiter (Redis shared when configured), and runs moderation before Mongo persistence and broadcast.

## AI grounding

Ask facts are computed from match and ball records. Top scorer, current batters/bowler, boundaries and recent-over facts are sourced from stored simulated deliveries. Unsupported facts are refused. Gemini receives only these facts and may rephrase the verified answer; numeric output is checked. Commentary runs asynchronously after ball persistence/broadcast. Innings summary highlights are calculated from recorded totals, overs, boundaries and extras.

## Frontend, PWA and push

`client/src/App.tsx` implements match state, ball replay, login, predictions, chat, leaderboard, Ask, push permission and voice controls. `client/src/offline.ts` stores public scorecard snapshots in IndexedDB. `client/public/sw.js` caches the app shell and handles push notifications; it does not cache APIs or JWTs. Browser speech recognition is optional and has text input fallback. Push subscriptions are saved in Mongo and expired endpoints are removed after delivery failures.

## Trade-offs and scaling limits

The demo match transitions through two 20-over innings, then starts a new cycle with the same match ID and globally increasing ball sequence. If Redis is absent, multiple backend instances must not be run. At high concurrency, queue AI work, add observability, and size Mongo/Redis from measured traffic. Deployment still requires external account configuration.
