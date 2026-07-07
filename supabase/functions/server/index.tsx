import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import * as kv from "./kv_store.tsx";
const app = new Hono();

// Enable logger
app.use('*', logger(console.log));

// Enable CORS for all routes and methods
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

// Health check endpoint
app.get("/make-server-a368e811/health", (c) => {
  return c.json({ status: "ok" });
});

// ---- Leaderboard ----
// Entries are stored individually under "leaderboard:entry:<id>" so we can
// list them all with getByPrefix. This keeps writes cheap (one row per
// submission) instead of read-modify-write on a single giant array, which
// matters once multiple players are submitting scores at the same time.

const LEADERBOARD_PREFIX = "leaderboard:entry:";
const MAX_ENTRIES_RETURNED = 200;

// GET /make-server-a368e811/leaderboard - list entries (optionally filtered)
app.get("/make-server-a368e811/leaderboard", async (c) => {
  try {
    const entries = await kv.getByPrefix(LEADERBOARD_PREFIX);
    const difficulty = c.req.query("difficulty");
    const filtered = difficulty
      ? entries.filter((e: any) => e.difficulty === difficulty)
      : entries;

    filtered.sort((a: any, b: any) => a.score - b.score || a.timestamp - b.timestamp);

    return c.json({ entries: filtered.slice(0, MAX_ENTRIES_RETURNED) });
  } catch (err) {
    console.log("Error fetching leaderboard:", err);
    return c.json({ error: "Failed to fetch leaderboard" }, 500);
  }
});

// POST /make-server-a368e811/leaderboard - submit a new score
app.post("/make-server-a368e811/leaderboard", async (c) => {
  try {
    const body = await c.req.json();
    const { username, difficulty, attempts, rangeMax, score } = body ?? {};

    if (
      typeof username !== "string" || username.trim().length < 2 || username.trim().length > 20 ||
      !["easy", "medium", "hard"].includes(difficulty) ||
      typeof attempts !== "number" || attempts < 1 ||
      typeof rangeMax !== "number" ||
      typeof score !== "number"
    ) {
      return c.json({ error: "Invalid leaderboard entry" }, 400);
    }

    const id = crypto.randomUUID();
    const entry = {
      id,
      username: username.trim().slice(0, 20),
      difficulty,
      attempts,
      rangeMax,
      score,
      timestamp: Date.now(),
    };

    await kv.set(`${LEADERBOARD_PREFIX}${id}`, entry);

    return c.json({ entry });
  } catch (err) {
    console.log("Error saving leaderboard entry:", err);
    return c.json({ error: "Failed to save score" }, 500);
  }
});

Deno.serve(app.fetch);