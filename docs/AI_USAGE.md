# AI use and limits

- **Commentary:** Gemini receives only the delivery runs, wicket, extras and over/ball location. It runs after ball persistence and broadcast. If not configured or it fails, a stored `unavailable` status is broadcast; no AI text is fabricated.
- **Ask the Match:** deterministic score, over, run rate, top scorer, current batter, current bowler, boundaries and recent-over facts come from MongoDB. Unsupported data is explicitly refused. Gemini can only rephrase the verified answer, with a numeric-value check.
- **Moderation:** every chat post is checked before persistence. Missing keys, timeouts and invalid classifier output fail closed with 503. Categories include hate, abuse, threats and clearly harmful messages. Automated moderation can make mistakes and is not a substitute for human review.
- **Innings summaries:** summary facts are calculated from persisted deliveries; the generated summary is prompted to use only those facts. Exactly three highlights are calculated from stored runs, overs, boundaries and extras. AI unavailable status is retained when Gemini cannot generate prose.

Gemini requests can leave the local process and are subject to Google AI service terms. Set `GEMINI_API_KEY` only in the ignored local `.env` or hosting secret manager.
