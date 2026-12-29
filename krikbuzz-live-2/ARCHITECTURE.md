# Architecture

```mermaid
flowchart LR
  Browser[React / Vite PWA] -->|HTTP JSON /api/*| API[Express API]
  Browser <-->|Socket.IO /ws| Hub[Match Rooms]
  API --> Store[DataStore Facade]
  Store --> Mongo[(MongoDB Atlas via Mongoose)]
  Store -.->|Fallback when URI unset/unreachable| Memory[(In-Memory Store)]
  Sim[Backend Cricket Simulator] --> Store
  Sim --> Hub
  API --> Gemini[Gemini Interactions API]
  Sim -.->|Opt-in AUTO_AI_COMMENTARY=true| Gemini
  API -.->|Optional scorecard cache| Redis[(Redis / Upstash)]
  Browser --> LS[(localStorage Offline Snapshot)]
  Browser --> SW[Workbox Service Worker]
  SW --> Browser
```

## Single-Platform Topology

Krikbuzz Live runs as **one unified Node.js web service** (`server.ts` bundled to `server.js` via `esbuild` for production). Both the React SPA and the Express + Socket.IO backend share the same origin and port (`process.env.PORT` or `3000`, bound to `0.0.0.0`).

- Frontend SPA: `/` (served from `dist/` in production; Vite middleware with `hmr: false, ws: false` in development)
- REST API: `/api/...` (registered before the SPA fallback; unknown `/api/*` paths return JSON `404`)
- Real-time Socket.IO: `/ws` (attached to the same `http.Server`)
- Health checks: `/api/health` and `/api/health/ready`
- Hosting config: `render.yaml` defines one Render Web Service (`npm ci && npm run build` / `npm start`)

## Backend and Data

- Entry point: `server.ts` configures `helmet`, `express.json`, `cookie-parser`, global `/api` rate limiting, all 7 route modules, Socket.IO initialization, graceful shutdown (`SIGTERM` / `SIGINT`), and resumes active matches on boot.
- Configuration: `server/config.ts` loads `.env` via `dotenv`, defines safe runtime defaults, and uses an ephemeral random `JWT_SECRET` fallback only when unset in dev/preview.
- Mongoose models (`server/models/index.ts`):
  - `User` (unique lowercase `email` index, `role: 'fan' | 'admin'`, points and prediction counters)
  - `Match` (unique `matchId` index, status, scores, squads, `simulatorState`)
  - `Ball` (unique `eventId` index, compound `{ matchId: 1, seq: -1 }` index)
  - `Commentary` (unique `eventId` index, compound `{ matchId: 1, seq: -1 }` index)
  - `InningsSummary` (unique compound `{ matchId: 1, inningsNumber: 1 }` index)
  - `Prediction` (compound `{ userId: 1, matchId: 1, category: 1 }` index, lock/resolution status)
  - `ChatMessage` (unique `eventId` index, compound `{ matchId: 1, timestamp: -1 }` index, soft-delete `deleted` flag)
  - `PushSubscription` (unique `endpoint` index for future web push delivery)
- Persistence facade (`server/store/db.ts`): Connects to MongoDB Atlas via Mongoose when `MONGODB_URI` is configured (`MONGODB_DB_NAME` defaults to `krikbuzz_live`), and cleanly falls back to an authoritative in-memory store with identical interfaces when `MONGODB_URI` is unset or unreachable. All date reads and writes go through `safeDate()` / `safeIsoDate()` so missing or malformed date fields in existing records never crash startup.
- Optional Redis cache (`server/services/redis.ts`): Connects only when `REDIS_URL` is provided and caches `/api/matches/:id/scorecard` responses with a 2-second TTL. All Redis errors degrade silently so the app works fully without Redis.

## Cricket Simulator

`server/services/simulator.ts` is the sole authoritative source for match scoring.

- Prevents duplicate simulator instances per match using an in-memory `timers` map (`Map<string, NodeJS.Timeout>`) and a `ticking` concurrency guard.
- Generates one delivery every 2.5 seconds (`config.ballIntervalMs = 2500`) across powerplay, middle, and death-over probability distributions.
- Handles `dot`, `single`, `double`, `triple`, `four`, `six`, `wicket`, `wide`, `no-ball`, `bye`, and `leg-bye`.
- Maintains strike rotation (odd runs and end-of-over swap), bowler rotation (no consecutive overs, 4-over T20 cap), extras, partnerships, fall of wickets, over summaries, innings transitions, match completion, and Player of the Match calculation.
- Persists each ball, commentary line, innings summary, and match snapshot via `dataStore` before broadcasting.
- On startup, `resumeActiveMatchesOnBoot()` resumes any match with `status: 'live'`, isolating per-match errors so a single legacy document cannot halt boot.
- Pure helper `applyDeliveryToInnings()` is exported for direct unit testing.

## Real-Time Socket.IO and Replay

- Server (`server/socket.ts`): Mounted at `path: '/ws'` with match-specific rooms (`match:${matchId}`). Supports query parameters `?matchId=demo&since=TIMESTAMP` and the `match:join` event.
- On connect/join, the server emits `match:snapshot` with the current match, innings, squads, recent balls, and commentary. When `since > 0`, it queries persisted balls, commentary, and chat messages after that timestamp and emits `match:recovery`.
- Events emitted: `ball:new`, `commentary:new`, `scorecard:update`, `match:status`, `chat:message`, `chat:deleted`.
- Client (`src/context/MatchContext.tsx`): Deduplicates incoming events by unique `eventId`, tracks the latest event timestamp for recovery on reconnect, and reports honest connection states (`LIVE`, `CONNECTING`, `RECONNECTING`, `OFFLINE`, `PAUSED`, `COMPLETED`). `LIVE` is shown only after a confirmed Socket.IO connection and fresh server snapshot.

## Authentication, Predictions, Chat, and Admin

- Authentication (`server/services/auth.ts`, `server/routes/auth.ts`):
  - Email normalization (`trim().toLowerCase()`), `bcryptjs` password hashing, signed JWT tokens, and auth route rate limiting (30 requests / 15 min).
  - Supports both `Authorization: Bearer <token>` (held in memory in `src/lib/api.ts`) and `HttpOnly` session cookies (`SameSite=None; Secure; Partitioned` on HTTPS, `SameSite=Lax` on local HTTP) with origin verification on cookie-authenticated mutations.
  - Normal signup always assigns `role: 'fan'` and never auto-promotes an existing fan account to admin.
  - If `ADMIN_EMAIL` / `ADMIN_PASSWORD` are unset and no admin exists yet, `POST /api/auth/setup-admin` allows a one-time locked claim from `/admin`.
- Predictions (`server/routes/predictions.ts`, `server/services/predictions.ts`):
  - Four markets: `winner` (50 pts), `total_runs` (75 pts), `next_wicket` (40 pts), and `player_of_match` (100 pts).
  - Locks `total_runs` once innings 2 begins, locks `winner` in the final 4 overs of innings 2, and rejects duplicate pending predictions per `(userId, matchId, category)`.
  - Automatically settles `next_wicket` when a wicket falls, `total_runs` after innings 1, and `winner` / `player_of_match` on match completion.
  - Overall and weekly leaderboards (`GET /api/predictions/leaderboard`) are computed from stored records.
- Live chat (`server/routes/chat.ts`):
  - Persists messages per match, requires authentication to post, rate-limits at 15 messages/minute per IP, blocks basic link/repetition spam patterns, and supports admin soft-delete moderation (`DELETE /api/chat/:matchId/:messageId`).
- Admin dashboard (`server/routes/admin.ts`):
  - Protected by `requireAdmin` on the backend. Exposes user/match/ball/prediction counts, storage/Redis/Gemini status, simulator controls (`start`, `pause`, `resume`, `stop`, `reset`), and chat moderation.

## AI Grounding

`server/services/gemini.ts` uses the official `@google/genai` SDK via the Interactions API (`ai.interactions.create`, `store: false`) exclusively on the server (`GEMINI_API_KEY` is never exposed to the browser; default model `gemini-helium`).

- Context builder passes verified match facts (score, overs, CRR, RRR, target, partnership, active batters, active bowler, recent balls) into every prompt.
- `POST /api/ai/ask` and `POST /api/ai/summary` answer user questions and summarize the match; forecasts are instructed to be labeled as estimates.
- When `GEMINI_API_KEY` is unset or a provider call fails, deterministic scorecard-grounded responses are returned and labeled `source: 'fallback'`.
- Automatic background AI commentary during simulator ticks is **disabled by default** (`AUTO_AI_COMMENTARY=false`) to preserve free-tier daily quota for interactive Assistant requests.
- A built-in `429` / `RESOURCE_EXHAUSTED` cooldown circuit breaker pauses outbound Gemini calls until retry time and logs once instead of repeating warnings per ball.

## Frontend, PWA, and Offline Support

- Routing (`src/App.tsx`): 11 pages under `src/pages/` — `HomePage`, `LiveMatchPage`, `MatchDetailsPage`, `PredictionsPage`, `LeaderboardPage`, `LiveChatPage`, `AssistantPage`, `ProfilePage`, `AdminPage`, `LoginPage`, and `SignupPage`.
- Shared UI (`src/components/`): `Layout`, `StatusIndicator`, `TeamCrest`, `BallChip`, `ScorecardTable`, `CommentaryFeed`, `MatchCharts` (Recharts), and `PWAInstallButton`.
- Theme (`src/index.css`): Dark-first Tailwind CSS v4 palette (`#090B0E` canvas, `#11151B` surfaces) with `Barlow Condensed`, `Plus Jakarta Sans`, and `IBM Plex Mono` (`tabular-nums`).
- PWA (`vite.config.ts`, `public/`): Configured via `vite-plugin-pwa` with `icon.svg`, `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, `apple-touch-icon.png`, workbox app-shell caching, and `navigateFallbackDenylist: [/^\/api/, /^\/ws/]`.
- Offline cache (`src/lib/pwa.ts`): Saves public scorecard snapshots in `localStorage` under `krikbuzz:scorecard:<matchId>` with a `savedAt` timestamp. Never stores JWTs in `localStorage`. When offline, the UI shows the saved timestamp and explicitly marks the state `OFFLINE`.

## Trade-Offs and Scaling Limits

- Single-process simulator timers and the optional Redis scorecard cache do not yet implement a distributed simulator leader lease or Socket.IO Redis adapter. Run **one** web instance when using the built-in simulator to prevent duplicate ball generation.
- The `PushSubscription` Mongoose model is defined for future web push integration, though VAPID push delivery routes and UI permissions are not wired yet.
- Rate limiters use Express's default in-memory store rather than Redis-backed shared limits.
- Client production JS bundle currently exceeds 500 kB minified (Recharts, Socket.IO client, React Router). Code-splitting routes can reduce initial load size further.
