# Better at Chess

A personal chess coach on the web: enter a Chess.com username and get a detailed
analysis of your games, a coach that tells you what to learn next, training bots
tuned to your weaknesses, an opening trainer with spaced repetition, and puzzles
(including ones built from your own mistakes).

**Languages:** English, Italiano, Deutsch (follows the phone's language at first visit) — full localization including
coach, tutor, lessons, reports and chess notation (piece letters per language).
The chosen language is saved on the device and wins over defaults on every visit.

## Run locally

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # unit tests (engine, openings, puzzles, i18n completeness, analysis)
npm run build   # production build
npm start
```

## Architecture

- **Next.js (App Router) + TypeScript**, mobile-first, installable PWA
  (`public/manifest.webmanifest`, service worker in `public/sw.js`).
- **`app/api/chesscom/route.ts`** — server route to the Chess.com Published-Data
  API (profile, stats, game archives, daily puzzle) with an identifying
  User-Agent and HTTP caching. The API is public and read-only; no password is
  ever asked and no move can be played on Chess.com from here.
- **`lib/engine.ts`** — internal chess engine (alpha-beta with piece-square
  tables, capture/check search at the leaves, mate detection) powering bots,
  the tutor, blunder warnings and game reports. Rules via `chess.js` (version
  pinned: the search uses its internal move generator for speed).
- **Road to the goal** (`lib/diagnosis.ts`, `lib/training.ts`,
  `components/Plan.tsx`) — the last 50 rapid games are checked in the browser;
  each big mistake gets a type, the three costliest become today's 20 minutes,
  and every mistake becomes a position to solve again (spaced repetition).
- **`lib/analysis.ts`** — statistics over imported games (colour, openings,
  terminations, clock use, conversion, endgames) and the coach plan derived
  from them. Every number shows its sample size and date range.
- **`lib/openings.ts`** — 15 openings / 33 variants with ideas, traps and
  middlegame plans in EN/IT/DE; guided lessons, tree drills, sparring and
  spaced repetition.
- **`lib/i18n.ts`** — complete EN/IT/DE dictionary; an automated test fails if
  a key or placeholder is missing in any language.
- **Progress on device** — deliberately no login and no database: username,
  language, mastery, puzzle rating, bot games and personal puzzles live in
  `localStorage`, with JSON export/import in Settings so nothing is lost when
  switching device. A future multi-device version would add accounts + DB.

## Limits, stated plainly

- Chess.com data is public/read-only: analysis covers archived games only.
- The internal engine is a training engine (shallow search), not
  Stockfish: evaluations are indicative, labelled as estimates in the UI flow.
- Progress does not sync between devices unless exported/imported.
- Daily refresh happens when you open the app / press Update (no server cron
  in this version); API responses are cached for an hour (Update
  asks again after five minutes). Only the latest 2,500 games are downloaded.

## Deploy (Vercel)

Import the repo in Vercel, framework preset Next.js, no environment variables
needed. `npm run build` must pass; the only server route is `/api/chesscom`.
