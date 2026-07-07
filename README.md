# NumQuest

A number guessing game I built with a proper global leaderboard, not just a local high-score list. You pick a difficulty, guess the number, and your score gets saved to a shared backend so it's visible to anyone else playing — not just stuck on your own device.

I wanted to go beyond "just a UI" for this one and actually wire up a real backend, so this has a small API behind it, a database, and the frontend keeps polling that API every few seconds so the leaderboard updates without anyone refreshing the page.

## What it does

There are three difficulty levels — Easy (1–10), Medium (1–50), Hard (1–100) — each with its own scoring multiplier, so a hard win is worth more than an easy one even with the same number of attempts. Fewer guesses and higher difficulty means a better score.

Besides the leaderboard, it also keeps track of your own stats on your device — average attempts per difficulty, best scores, total wins — so you can see if you're actually improving over time.

If your internet drops or the server doesn't respond, it doesn't just break — it falls back to the last leaderboard it had saved and shows you it's offline, then syncs back up once it can reach the server again.

## Built with

- React + TypeScript for the frontend
- Vite for the dev server / build
- Tailwind CSS for styling, plus some hand-written CSS animations (the particle background, glow effects, shake animation on wrong input, etc.)
- shadcn/ui components where it made sense
- Lucide for icons
- A Deno + Hono backend (small serverless API) for the leaderboard endpoints
- Supabase (Postgres) as the actual database storing the scores

## Running it

\`\`\`bash
npm install
npm run dev
\`\`\`

\`npm run build\` for a production build.

The leaderboard talks to two endpoints on the backend (in \`supabase/functions/server\`):

- \`GET /make-server-a368e811/leaderboard\` — pulls the current scores
- \`POST /make-server-a368e811/leaderboard\` — submits a new one

## Notes to self / things I'd still like to add

- Right now the leaderboard just polls every 4 seconds instead of updating instantly — actual push-based realtime is possible with Supabase but needs a bit more setup
- Would like accounts at some point so stats aren't tied to a single device
- Maybe a daily/weekly reset for the leaderboard so it's not dominated by whoever played first

---

Built by KalaPlate — this is one of a few small projects I'm working through while learning web dev.
