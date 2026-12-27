# API and event reference

All JSON responses use UTF-8. Authentication uses `Authorization: Bearer <JWT>`; signup always creates a `fan` account.

| Method | Path | Auth | Result |
| --- | --- | --- | --- |
| GET | `/api/health` | No | Exactly `{ "status": "ok" }` |
| POST | `/api/auth/signup` | No | `{ token, user: { id, email, name, role } }`; duplicate is 409 |
| POST | `/api/auth/login` | No | `{ token, user: { id, email, name, role } }` |
| GET | `/api/matches` | No | Match documents and live scoreboard fields |
| GET | `/api/matches/:id/balls?since=0&limit=200` | No | `{ balls: [...] }`, ascending sequence, `limit` max 500 |
| GET | `/api/matches/:id/scorecard` | No | Current innings batting/bowling aggregates |
| GET | `/api/admin/status` | Admin | Safe operational state only; no secrets |
| POST | `/api/matches/:id/predictions` | Fan | Body `{ innings, over, bucket }` |
| GET | `/api/matches/:id/leaderboard` | No | Ranked points and correct prediction counts |
| GET | `/api/matches/:id/chat` | No | `{ messages: [...] }`, newest 50 by default |
| POST | `/api/matches/:id/chat` | Fan | Body `{ text }`; 422 blocked, 429 rate-limited, 503 moderation unavailable |
| POST | `/api/matches/:id/ask` | No | Body `{ question }`, response `{ answer }` |
| POST | `/api/matches/:id/simulate` | Admin | Manual development tick |
| GET | `/api/matches/:id/summary/:innings` | No | Innings summary and three verified highlights when available |
| GET | `/api/push/public-key` | No | VAPID public key, or 503 if not configured |
| POST/DELETE | `/api/push/subscribe` | Fan | Register/remove current user's push subscription |

## WebSocket

Socket.IO path: `/ws`. Query: `matchId=demo&since=<last sequence>`. Ball event: `{ "type": "ball", "seq": 123, "matchId": "demo", ...ballFields }`. Other events: `chat`, `commentary`, `score`, `leaderboard:update`, `innings:summary`, `innings:complete`, `match:complete`. Clients deduplicate by `(matchId, seq)` and request HTTP replay when they observe a gap.
