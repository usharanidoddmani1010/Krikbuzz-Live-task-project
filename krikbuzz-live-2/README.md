# Krikbuzz Live

A single-platform, full-stack real-time cricket live-score web application built with **React + TypeScript + Vite**, **Node.js + Express + Socket.IO**, **MongoDB Atlas (Mongoose)**, optional **Redis**, **Google Gemini API**, and **PWA offline support**.

Both the React frontend and Express/Socket.IO backend are served from **one Node.js web service** and **one URL** using same-origin routes:

- Frontend SPA: `/`
- REST API: `/api/...`
- Socket.IO: `/ws` (`?matchId=demo&since=TIMESTAMP`)
- Health check: `/api/health`
- Readiness check: `/api/health/ready`

---

## Features

- **Live Match Centre (`demo`)**: Real-time scores, overs, wickets, CRR, RRR, active batters & bowler, extras, partnerships, fall of wickets, innings summaries, and ball-by-ball commentary.
- **Authoritative Backend Cricket Simulator**: Generates a ball every 2.5 seconds on the backend with dot balls, 1s, 2s, 3s, 4s, 6s, wickets, wides, no-balls, byes, leg-byes, strike rotation, over rotation, innings transitions, and match completion. Duplicate simulator instances are prevented per match ID.
- **Same-Origin Socket.IO**: Match rooms, unique event IDs, automatic reconnection, and missed-event recovery (`since=TIMESTAMP`).
- **AI Cricket Assistant & Commentary**: Uses `@google/genai` (Interactions API) strictly on the server with real live scorecard context. Falls back gracefully to deterministic grounded commentary when `GEMINI_API_KEY` is unset.
- **Predictions & Leaderboard**: Match winner, 1st innings total runs, next wicket method, and Player of the Match with locking, automatic scoring, and overall/weekly leaderboards computed from stored records.
- **Live Chat**: Real-time match rooms, persistence, rate limiting, spam protection, and admin moderation.
- **Authentication & RBAC**: Signup, login, logout, JWT + bcryptjs password hashing, normalized unique email indexes, and server-verified Fan/Admin roles. No existing fan account is ever auto-promoted to admin.
- **Admin Dashboard**: Start, pause, resume, stop, and reset the demo simulator, inspect registered users, moderate chat, and view real backend health.
- **PWA & Offline Mode**: Installable web manifest, PNG icons, service worker, in-app install prompt, and clearly timestamped offline cached scorecards. Connection badges accurately report `LIVE`, `CONNECTING`, `RECONNECTING`, `OFFLINE`, `PAUSED`, or `COMPLETED`.

---

## Environment Variables

Copy `.env.example` to `.env` locally (never commit `.env` to GitHub).

| Variable | Required | Description |
| --- | --- | --- |
| `NODE_ENV` | No | `development` locally, `production` on Render. |
| `PORT` | No | Listening port (defaults to `3000`; Render injects its own `PORT`). |
| `MONGODB_URI` | Prod | MongoDB Atlas connection string. If omitted locally, Krikbuzz Live runs using an authoritative in-memory store so the preview works immediately. |
| `MONGODB_DB_NAME` | No | Database name (default: `krikbuzz_live`). |
| `JWT_SECRET` | Prod | Secret key used to sign JWT tokens. Use a long random string (`openssl rand -hex 32`). Render auto-generates this via `render.yaml`. |
| `JWT_EXPIRES_IN` | No | JWT expiration duration (default: `7d`). |
| `GEMINI_API_KEY` | Optional | Server-side Google Gemini API key. If unset, AI features use deterministic grounded match-stat responses. |
| `GEMINI_MODEL` | No | Gemini model name (default: `gemini-helium`). |
| `REDIS_URL` | Optional | Upstash or standard Redis URL for scorecard caching. The app works completely without Redis. |
| `ADMIN_EMAIL` | Optional | Optional initial admin email. Leave blank with `ADMIN_PASSWORD` to claim the first admin once via `/admin`. |
| `ADMIN_PASSWORD` | Optional | Optional initial admin password. Never auto-promotes an existing fan account. |

### How to Obtain Credentials

1. **MongoDB Atlas (`MONGODB_URI`)**:
   - Sign in at [mongodb.com/atlas](https://www.mongodb.com/atlas) and create a free M0 cluster.
   - Under **Database Access**, create a database user with Read/Write permissions.
   - Under **Network Access**, allow access from your hosting platform (`0.0.0.0/0` for Render or your specific egress IPs).
   - Click **Connect -> Drivers -> Node.js** and copy the `mongodb+srv://...` connection string into `MONGODB_URI`.

2. **Google Gemini API (`GEMINI_API_KEY`)**:
   - Visit [Google AI Studio](https://aistudio.google.com/apikey).
   - Create an API key and set it as `GEMINI_API_KEY` in your `.env` or Render environment settings.

3. **Optional Upstash Redis (`REDIS_URL`)**:
   - Create a free Redis database at [upstash.com](https://upstash.com) and copy the `rediss://...` URL.

---

## Local Development & Testing

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env

# 3. Start the unified dev server (Express + Socket.IO + Vite middleware on port 3000)
npm run dev

# 4. Run automated tests
npm test

# 5. Type-check and run production build
npm run lint
npm run build
npm start
```

Open `http://localhost:3000` in your browser and navigate to **Live Match** (`/live`) to watch the built-in `demo` match update in real time.

---

## Single-Platform Deployment on Render

This repository includes a `render.yaml` Blueprint for deploying the **entire** Krikbuzz Live application as **one Render Web Service** on **one URL**.

1. Push this project to a GitHub repository (ensure `.env` is ignored by `.gitignore`).
2. In the [Render Dashboard](https://dashboard.render.com), choose **New -> Blueprint** (or **New -> Web Service** connected to your repo).
3. Render reads `render.yaml` automatically:
   - **Build Command**: `npm ci && npm run build`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
4. Enter your secret environment variables in Render's **Environment** panel:
   - `MONGODB_URI`
   - `GEMINI_API_KEY` *(optional)*
   - `REDIS_URL` *(optional)*
   - `ADMIN_EMAIL` & `ADMIN_PASSWORD` *(optional — or claim first admin on `/admin` right after first deploy)*
   - `JWT_SECRET` is automatically generated if using the Blueprint.
5. Deploy and verify:
   - `GET https://<your-render-service>.onrender.com/api/health` returns `{"status":"ok",...}`
   - `GET https://<your-render-service>.onrender.com/api/health/ready` reports `database: "connected"`
   - Open `/live` and confirm the status badge displays `LIVE` and balls arrive every 2.5 seconds.
   - Do **not** configure any separate frontend service or backend deployment URL env var — everything runs on the same origin.

---

## API Routes Summary

- **Auth**: `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/profile`, `GET /api/auth/admin-status`, `POST /api/auth/setup-admin`
- **Matches**: `GET /api/matches`, `GET /api/matches/:id`, `GET /api/matches/:id/scorecard`, `GET /api/matches/:id/balls`, `GET /api/matches/:id/commentary`
- **Predictions**: `GET /api/predictions`, `POST /api/predictions`, `GET /api/predictions/leaderboard?range=overall|weekly`
- **Chat**: `GET /api/chat/:matchId`, `POST /api/chat/:matchId`, `DELETE /api/chat/:matchId/:messageId`
- **AI**: `POST /api/ai/ask`, `POST /api/ai/summary`
- **Admin**: `GET /api/admin/stats`, `POST /api/admin/matches/:id/start`, `POST /api/admin/matches/:id/pause`, `POST /api/admin/matches/:id/resume`, `POST /api/admin/matches/:id/stop`, `POST /api/admin/matches/:id/reset`
- **Health**: `GET /api/health`, `GET /api/health/ready`
