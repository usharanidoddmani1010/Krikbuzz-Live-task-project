# 20-minute walkthrough notes

1. **Architecture (2 min):** `ARCHITECTURE.md` diagrams React/Vite, Express, Socket.IO, MongoDB, Redis and Gemini.
2. **Data and auth (3 min):** `server/src/models/index.ts` defines unique keys. Signup hashes passwords with bcrypt and always sets role `fan`. `JWT_SECRET` must be supplied through `.env`; an initial admin can be provisioned by environment variables.
3. **Scoring and simulation (3 min):** `generateBall` in `server/src/index.ts` creates a sequence, delivery legality and batter/bowler identities. `describeDelivery`, `bucketFor` and `predictionPoints` in `server/src/services/cricket.ts` are small deterministic rules.
4. **Realtime (3 min):** clients connect to `/ws`, replay balls after their last sequence, deduplicate by sequence and fetch missing data if a gap appears. Redis adapter and a renewable simulator lease coordinate multiple instances when configured.
5. **Predictions and chat (2 min):** a Mongo unique index blocks duplicate predictions. Completed-over aggregation awards 10/3/0 via an atomic `scoredAt` update. Chat checks a Redis or local 5-per-10-second limiter, moderates, persists, then broadcasts.
6. **AI (3 min):** commentary runs after ball persistence and can’t block the scoreboard. Ask facts are calculated from stored scores and deliveries before Gemini rephrases. Moderation fails closed if Gemini is unavailable. Innings highlights are derived from real ball records.
7. **PWA and scale (2 min):** `client/src/offline.ts` stores public scorecard snapshots in IndexedDB. `client/public/sw.js` caches the shell, handles push and opens the match link. Browser speech is optional. Without Redis, run one API process.
8. **Testing and limits (2 min):** `npm test`, `npm run build`, and `npm run test:load` cover the current verified work. The match ends after two 20-over innings; automatic rollover and real hosting remain incomplete.
