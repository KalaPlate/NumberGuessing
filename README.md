
  # Build Number Guessing Game

  This is a code bundle for Build Number Guessing Game. The original project is available at https://www.figma.com/design/4pXhw4kFsOO6pUuHJ0i6V1/Build-Number-Guessing-Game.

  ## Running the code

  Run `npm i` to install the dependencies.

  Run `npm run dev` to start the development server.

  ## Real-time leaderboard

  Scores are stored globally via a Supabase Edge Function (`supabase/functions/server`),
  backed by the `kv_store_a368e811` table, and exposed at:

  - `GET /make-server-a368e811/leaderboard` — list all scores (optionally `?difficulty=easy|medium|hard`)
  - `POST /make-server-a368e811/leaderboard` — submit `{ username, difficulty, attempts, rangeMax, score }`

  The frontend (`src/app/lib/leaderboardApi.ts`) calls this function directly using the
  project's public anon key from `utils/supabase/info.tsx` — no extra setup needed if you're
  running this inside Figma Make, since the function deploys automatically.

  While the Leaderboard screen is open, the app polls the endpoint every 4 seconds so new
  scores from any player show up live (a pulsing "Live" indicator confirms this, and there's
  a manual refresh button too). If the request fails — e.g. no network — the app falls back
  to the last cached copy in `localStorage` and shows an "Offline" badge instead. A score
  submitted while offline is shown right away with a "syncing…" tag and gets reconciled with
  the server once the game can reach it again.
  