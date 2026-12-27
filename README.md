# Krikbuzz Live

A mobile-first real-time cricket match centre with a persistent simulated `demo` match.

## Features

- React, Vite and TypeScript frontend with responsive live score, ball-by-ball feed, fan sign-up/login, prediction cards, leaderboard, chat, Ask the Match and voice input.
- Express and TypeScript API with JWT auth, server-side fan/admin roles, and environment-driven first-admin provisioning.
- MongoDB models and indexes for users, matches, balls, predictions, chat, commentary, summaries and push subscriptions.
- Server-side simulator (default 7000 ms, `SIMULATOR_INTERVAL_MS`) with weighted cricket outcomes, extras, strike rotation and two 20-over innings.
- Socket.IO `/ws` live rooms, persisted replay, client gap recovery and deduplication.
- Prediction locking and 10/3/0 scoring, persistent chat, 5/10s rate limits, and moderation (Gemini when configured, local abuse filter otherwise; HTTP 422 on block).
- Gemini grounded Ask, async commentary and innings summaries with three data-derived highlights.
- Redis adapter, distributed simulator lease and shared chat limits when Redis is configured.
- Wicket Web Push, PWA manifest/service worker, public scorecard IndexedDB cache, offline indicator and browser speech input.

## Local setup

Use Node.js 20+ and MongoDB 7+. For local single-process use, Redis and Gemini may be omitted. Copy `.env.example` to `.env`; configure a fresh long `JWT_SECRET` and MongoDB URI. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` to provision the first admin account. The server hashes that password and creates the admin only if that email is not already present. `.env` is ignored by Git.

```powershell
npm install
npm run dev
```

Frontend: `http://localhost:5173`; backend: `http://localhost:4000`. Check health with `Invoke-RestMethod http://localhost:4000/api/health`; the exact response is `{ "status": "ok" }`. The demo simulator starts after MongoDB connects.

## Environment and integrations

See `.env.example`. `JWT_SECRET` must be configured before auth is enabled. `GEMINI_API_KEY` enables Ask phrasing, generated commentary, summaries and chat moderation. Chat fails closed with HTTP 503 if moderation is unavailable. `REDIS_URL` enables cross-instance adapter, simulator lease and shared rate limiting. Without Redis, run one backend process. VAPID keys enable wicket push delivery.

## API and WebSocket

Complete contracts are in [docs/API.md](docs/API.md). Required routes include:

- `GET /api/health`
- `POST /api/auth/signup`, `POST /api/auth/login`
- `GET /api/matches`, `GET /api/matches/:id/balls?since=0`
- `POST /api/matches/:id/predictions`, `GET /api/matches/:id/leaderboard`
- `POST /api/matches/:id/chat`, `POST /api/matches/:id/ask`
- Admin-only `POST /api/matches/:id/simulate`

Socket.IO path is `/ws`, with `matchId=demo&since=<sequence>`. Ball payloads retain the required `{ type: "ball", seq, matchId, ...ballFields }` contract. Clients deduplicate and repair sequence gaps with HTTP replay.

## Admin and test login

Signup always assigns the `fan` role. For first admin setup, configure `ADMIN_EMAIL` and `ADMIN_PASSWORD` in local `.env` or host secret settings before server startup. Clear them after the one-time account is provisioned if you prefer. There are no committed demo credentials. Create a fan through the registration form for evaluation; admin login uses the configured email/password.

## Testing

```powershell
npm test
npm run build
npm run test:load
```

The 50-client script requires a running server and MongoDB. It checks connections, two live events per client, fanout latency, gaps, duplicates, ordering and one reconnect replay. Results and limitations are tracked in [BUILD_STATUS.md](BUILD_STATUS.md).

## Deployment

Render configuration is in `render.yaml`; Vercel SPA routing is in `client/vercel.json`. Build the client with `VITE_API_URL` pointing at the persistent backend. Configure MongoDB Atlas, JWT, admin, Gemini, Redis and VAPID values through host secret settings. Use `/api/health` as backend health check. No deployment is claimed until real hosted URLs are configured and checked.

## Documentation

- [Architecture](ARCHITECTURE.md)
- [API](docs/API.md)
- [Testing](docs/TESTING.md)
- [AI usage and limitations](docs/AI_USAGE.md)
- [20-minute walkthrough](docs/WALKTHROUGH.md)
- [Build status and evidence](BUILD_STATUS.md)

## Known limitations

The demo match transitions through two 20-over innings, marks the result complete, then starts a new cycle under the same `demo` ID with globally increasing sequence numbers. AI, Redis and push require fresh credentials in local `.env` or deployment secret settings. The 50-client results are a local smoke test, not a public capacity guarantee. Hosted deployment and external account authorization remain outstanding.
