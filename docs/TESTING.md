# Testing guide

`npm test` runs cricket scoring helpers, exact health response and missing-secret authorization behavior. `npm run build` compiles the Express TypeScript backend and the Vite production client.

For the realtime load test, start MongoDB and `npm run dev:server` (or a production build). Run `npm run test:load`. It creates 50 WebSocket clients, waits for two balls, reports fanout spread/missing/duplicate/out-of-order events, disconnects one client and verifies a persisted replay on reconnect. `LOAD_URL` and `LOAD_API_URL` can override local URLs.

The load script measures local process delivery, not Internet latency or a public deployment. Integration coverage for successful auth and role promotion, Redis cross-instance delivery, Gemini moderation, VAPID delivery and browser offline/voice behavior still requires the matching configured services and test harnesses.
