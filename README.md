# HiveMind Daily

Five rapid-fire dilemmas a day. Don't pick your favorite — predict what the crowd picks.
React + Tailwind + Vite frontend (Ascend deep-space/mint design with a WebGL planet), Express backend, Redis (or in-memory).

## Run locally
```bash
npm install
cp .env.example .env     # set ADMIN_KEY; leave REDIS_URL empty for local dev
npm run dev              # frontend :5173 (proxies /api) + backend :8787
```
Needs Node 20+ (22 recommended).

## Redis keys
- `daily:{date}:round:{1-5}:counts` — hash `a`,`b` (HINCRBY per vote; seeded ~30-40 baseline votes)
- `user:{id}:run:{date}` — per-round results (HSETNX claim prevents double play)
- `user:{id}:played:{date}`, `user:{id}:streak`, `user:{id}:last`
- `submissions:queue` — list of player-submitted dilemmas
- `comments:{date}` — list of end-screen comments

## Scoring
Match the crowd +100 · close split (winner 50–55%) +50 upset bonus · streak multiplier ×1 + 0.25 per extra consecutive hit, max ×2.

## Moderation
`GET /api/admin/queue` with header `x-admin-key: <ADMIN_KEY>` lists submissions. Add approved ones to `server/seed.js`.

## Deploy
Push to GitHub, then either:
- **Render**: New → Blueprint → select repo (uses `render.yaml`). Add `REDIS_URL` (Upstash free Redis works).
- **Docker/Fly/Railway**: `Dockerfile` included; set `REDIS_URL` and `ADMIN_KEY`.

## Reddit / Devvit
The store layer (`server/store.js`) only uses HINCRBY/HSETNX/LPUSH-style commands, so the game logic in `server/index.js` ports to a Devvit Web server by swapping in `redis` from `@devvit/web/server` and replacing the `x-uid` header with the Reddit user id.
## Live Demo
Check out the live app here: [https://hivemind-id15.onrender.com]