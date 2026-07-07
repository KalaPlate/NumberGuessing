import { useState, useEffect, useRef, useCallback } from "react";
import { Trophy, Star, ArrowRight, RotateCcw, Share2, ChevronDown, BarChart3, Target, Zap, Clock, TrendingUp, Medal, Copy, Check, X, RefreshCw, WifiOff } from "lucide-react";
import { fetchLeaderboard, submitScore, type RemoteLeaderboardEntry } from "./lib/leaderboardApi";

type Difficulty = "easy" | "medium" | "hard";
type Screen = "landing" | "difficulty" | "game" | "win" | "leaderboard" | "stats";

interface LeaderboardEntry {
  id: string;
  username: string;
  difficulty: Difficulty;
  attempts: number;
  rangeMax: number;
  score: number;
  timestamp: Date;
  pending?: boolean; // true if submitted while offline and not yet confirmed by the server
}

interface PersonalStats {
  totalGames: number;
  avgAttemptsEasy: number;
  avgAttemptsMedium: number;
  avgAttemptsHard: number;
  bestScoreEasy: number;
  bestScoreMedium: number;
  bestScoreHard: number;
  winsByDifficulty: { easy: number; medium: number; hard: number };
}

const DIFFICULTY_CONFIG: Record<Difficulty, { label: string; max: number; multiplier: number; color: string; glow: string; badge: string }> = {
  easy:   { label: "Easy",   max: 10,  multiplier: 1, color: "from-emerald-500 to-teal-500",    glow: "shadow-emerald-500/30", badge: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" },
  medium: { label: "Medium", max: 50,  multiplier: 2, color: "from-amber-500 to-orange-500",    glow: "shadow-amber-500/30",   badge: "bg-amber-500/20 text-amber-400 border-amber-500/30" },
  hard:   { label: "Hard",   max: 100, multiplier: 3, color: "from-rose-500 to-pink-600",       glow: "shadow-rose-500/30",    badge: "bg-rose-500/20 text-rose-400 border-rose-500/30" },
};

const STORAGE_KEY = "numquest_leaderboard";
const STATS_KEY = "numquest_stats";

function loadLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return parsed.map((e: LeaderboardEntry & { timestamp: string }) => ({
      ...e,
      timestamp: new Date(e.timestamp),
    }));
  } catch {
    return [];
  }
}

function saveLeaderboard(entries: LeaderboardEntry[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {}
}

function fromRemote(entry: RemoteLeaderboardEntry): LeaderboardEntry {
  return { ...entry, timestamp: new Date(entry.timestamp) };
}

function mergeEntries(remote: LeaderboardEntry[], local: LeaderboardEntry[]): LeaderboardEntry[] {
  const remoteIds = new Set(remote.map((e) => e.id));
  const pendingOnly = local.filter((e) => e.pending && !remoteIds.has(e.id));
  return [...remote, ...pendingOnly];
}

function loadStats(): PersonalStats | null {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveStats(stats: PersonalStats) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {}
}

function formatDate(date: Date): string {
  const diff = Date.now() - date.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function getRankIcon(rank: number) {
  if (rank === 1) return <span className="text-amber-400 text-lg">🥇</span>;
  if (rank === 2) return <span className="text-slate-300 text-lg">🥈</span>;
  if (rank === 3) return <span className="text-amber-600 text-lg">🥉</span>;
  return <span className="font-mono text-muted-foreground text-sm w-6 text-center">{rank}</span>;
}

function GlowOrb({ className }: { className?: string }) {
  return <div className={`absolute rounded-full blur-3xl pointer-events-none ${className}`} />;
}

function ParticleField() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {Array.from({ length: 20 }).map((_, i) => (
        <div
          key={i}
          className="absolute w-1 h-1 rounded-full bg-violet-400/30"
          style={{
            left: `${Math.random() * 100}%`,
            top: `${Math.random() * 100}%`,
            animation: `float ${3 + Math.random() * 4}s ease-in-out infinite`,
            animationDelay: `${Math.random() * 4}s`,
          }}
        />
      ))}
    </div>
  );
}

function NavBar({ screen, onNavigate, username }: { screen: Screen; onNavigate: (s: Screen) => void; username: string }) {
  return (
    <nav className="fixed top-0 left-0 right-0 z-50 border-b border-violet-500/10 bg-[#07091a]/80 backdrop-blur-xl">
      <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
        <button onClick={() => onNavigate("landing")} className="flex items-center gap-2 group">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center shadow-lg shadow-violet-500/30 group-hover:shadow-violet-500/50 transition-shadow">
            <Target className="w-4 h-4 text-white" />
          </div>
          <span className="font-display font-bold text-white text-sm tracking-wide">NumQuest</span>
        </button>
        <div className="flex items-center gap-1">
          {(["leaderboard", "stats"] as Screen[]).map((s) => (
            <button
              key={s}
              onClick={() => onNavigate(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                screen === s
                  ? "bg-violet-500/20 text-violet-300 border border-violet-500/30"
                  : "text-muted-foreground hover:text-foreground hover:bg-white/5"
              }`}
            >
              {s === "leaderboard" ? "Leaderboard" : "My Stats"}
            </button>
          ))}
          {username && (
            <div className="ml-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/20 text-xs text-violet-300 font-medium">
              {username}
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}

function LandingScreen({ onStart }: { onStart: (name: string) => void }) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = () => {
    const trimmed = name.trim();
    if (!trimmed) { setError("Please enter your name"); return; }
    if (trimmed.length < 2) { setError("Name must be at least 2 characters"); return; }
    if (trimmed.length > 20) { setError("Name must be 20 characters or fewer"); return; }
    if (!/^[a-zA-Z0-9_\-. ]+$/.test(trimmed)) { setError("Only letters, numbers, spaces, and . _ - allowed"); return; }
    onStart(trimmed);
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 relative">
      <GlowOrb className="w-96 h-96 bg-violet-600/20 -top-20 -left-20" />
      <GlowOrb className="w-96 h-96 bg-blue-600/20 -bottom-20 -right-20" />
      <ParticleField />
      <div className="relative z-10 text-center max-w-md w-full">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-violet-500/30 bg-violet-500/10 text-violet-300 text-xs font-medium mb-8 backdrop-blur-sm">
          <Zap className="w-3 h-3" /> Number Guessing Game
        </div>
        <h1 className="font-display font-black text-5xl sm:text-6xl text-white mb-4 leading-none tracking-tight">
          Guess the<br />
          <span className="bg-gradient-to-r from-violet-400 to-blue-400 bg-clip-text text-transparent">
            Number
          </span>
        </h1>
        <p className="text-muted-foreground text-base mb-10 leading-relaxed">
          Challenge yourself across 3 difficulty levels.<br />Climb the global leaderboard.
        </p>
        <div className="bg-card/80 backdrop-blur-xl border border-violet-500/20 rounded-2xl p-6 shadow-2xl shadow-black/50">
          <label className="block text-left text-sm font-medium text-foreground mb-2">Your name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => { setName(e.target.value); setError(""); }}
            onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
            placeholder="Enter your username..."
            maxLength={20}
            className="w-full bg-input-background border border-violet-500/20 rounded-xl px-4 py-3 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-violet-500/60 focus:ring-2 focus:ring-violet-500/20 transition-all font-mono text-sm"
          />
          {error && <p className="mt-2 text-xs text-red-400 text-left">{error}</p>}
          <button
            onClick={handleSubmit}
            className="mt-4 w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white font-semibold flex items-center justify-center gap-2 transition-all shadow-lg shadow-violet-600/30 hover:shadow-violet-500/50 active:scale-95"
          >
            Start Playing <ArrowRight className="w-4 h-4" />
          </button>
        </div>
        <div className="mt-8 grid grid-cols-3 gap-4">
          {(["easy", "medium", "hard"] as Difficulty[]).map((d) => {
            const cfg = DIFFICULTY_CONFIG[d];
            return (
              <div key={d} className="bg-card/40 border border-violet-500/10 rounded-xl p-3 backdrop-blur-sm">
                <div className={`text-xs font-semibold mb-1 ${d === "easy" ? "text-emerald-400" : d === "medium" ? "text-amber-400" : "text-rose-400"}`}>{cfg.label}</div>
                <div className="font-mono text-2xl font-bold text-white">1–{cfg.max}</div>
                <div className="text-[10px] text-muted-foreground mt-1">{cfg.multiplier}× multiplier</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function DifficultyScreen({ username, onSelect }: { username: string; onSelect: (d: Difficulty) => void }) {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 relative">
      <GlowOrb className="w-80 h-80 bg-violet-600/15 top-10 right-10" />
      <GlowOrb className="w-80 h-80 bg-blue-600/15 bottom-10 left-10" />
      <div className="relative z-10 max-w-lg w-full">
        <div className="text-center mb-10">
          <p className="text-muted-foreground text-sm mb-2">Welcome, <span className="text-violet-300 font-semibold">{username}</span></p>
          <h2 className="font-display font-black text-4xl text-white">Choose Difficulty</h2>
        </div>
        <div className="space-y-4">
          {(["easy", "medium", "hard"] as Difficulty[]).map((d) => {
            const cfg = DIFFICULTY_CONFIG[d];
            return (
              <button
                key={d}
                onClick={() => onSelect(d)}
                className="w-full group bg-card/60 backdrop-blur-xl border border-violet-500/15 hover:border-violet-500/40 rounded-2xl p-5 flex items-center gap-4 transition-all hover:bg-card/80 hover:-translate-y-0.5 active:translate-y-0"
              >
                <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${cfg.color} flex items-center justify-center shadow-lg ${cfg.glow} group-hover:shadow-xl flex-shrink-0 transition-shadow`}>
                  <span className="font-mono font-bold text-white text-xs">{cfg.max}</span>
                </div>
                <div className="flex-1 text-left">
                  <div className="font-display font-bold text-white text-lg">{cfg.label}</div>
                  <div className="text-muted-foreground text-sm">Guess 1–{cfg.max} · {cfg.multiplier}× score multiplier</div>
                </div>
                <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-violet-300 group-hover:translate-x-1 transition-all" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

type FeedbackState = "none" | "high" | "low" | "win";

function GameScreen({
  username,
  difficulty,
  onWin,
  onQuit,
}: {
  username: string;
  difficulty: Difficulty;
  onWin: (attempts: number) => void;
  onQuit: () => void;
}) {
  const cfg = DIFFICULTY_CONFIG[difficulty];
  const [target] = useState(() => Math.floor(Math.random() * cfg.max) + 1);
  const [guess, setGuess] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [feedback, setFeedback] = useState<FeedbackState>("none");
  const [history, setHistory] = useState<{ val: number; hint: "high" | "low" }[]>([]);
  const [inputError, setInputError] = useState("");
  const [shake, setShake] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleGuess = useCallback(() => {
    const val = parseInt(guess, 10);
    if (isNaN(val) || val < 1 || val > cfg.max) {
      setInputError(`Enter a number between 1 and ${cfg.max}`);
      setShake(true);
      setTimeout(() => setShake(false), 400);
      return;
    }
    setInputError("");
    const newAttempts = attempts + 1;
    setAttempts(newAttempts);
    setGuess("");
    inputRef.current?.focus();

    if (val === target) {
      setFeedback("win");
      setTimeout(() => onWin(newAttempts), 800);
    } else {
      const hint = val > target ? "high" : "low";
      setFeedback(hint);
      setHistory((h) => [{ val, hint }, ...h].slice(0, 8));
    }
  }, [guess, target, attempts, cfg.max, onWin]);

  const progressPct = attempts === 0 ? 0 : Math.min(100, (attempts / (cfg.max / 2)) * 100);

  return (
    <div className="min-h-screen flex items-center justify-center px-4 pt-8 pb-16 relative">
      <GlowOrb className="w-64 h-64 bg-violet-600/10 top-20 left-0" />
      <GlowOrb className="w-64 h-64 bg-blue-600/10 bottom-20 right-0" />
      <div className="relative z-10 max-w-md w-full">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <span className={`px-3 py-1 rounded-full border text-xs font-semibold ${cfg.badge}`}>{cfg.label}</span>
            <span className="text-muted-foreground text-sm">1–{cfg.max}</span>
          </div>
          <button onClick={onQuit} className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1">
            <X className="w-3 h-3" /> Quit
          </button>
        </div>

        <div className="bg-card/70 backdrop-blur-xl border border-violet-500/20 rounded-2xl p-6 shadow-2xl shadow-black/50 mb-4">
          <div className="text-center mb-6">
            <div className="font-mono text-5xl font-bold text-white mb-1 tabular-nums">
              {attempts}
            </div>
            <div className="text-muted-foreground text-xs">attempts</div>
          </div>

          {feedback !== "none" && (
            <div
              className={`mb-4 py-3 px-4 rounded-xl text-center font-semibold text-sm transition-all ${
                feedback === "high"
                  ? "bg-rose-500/15 border border-rose-500/30 text-rose-300"
                  : feedback === "low"
                  ? "bg-blue-500/15 border border-blue-500/30 text-blue-300"
                  : "bg-emerald-500/15 border border-emerald-500/30 text-emerald-300"
              }`}
            >
              {feedback === "high" && "📉 Too high! Go lower"}
              {feedback === "low" && "📈 Too low! Go higher"}
              {feedback === "win" && "🎉 Correct!"}
            </div>
          )}

          <div className="flex gap-2">
            <input
              ref={inputRef}
              type="number"
              value={guess}
              onChange={(e) => { setGuess(e.target.value); setInputError(""); }}
              onKeyDown={(e) => e.key === "Enter" && handleGuess()}
              placeholder={`1 – ${cfg.max}`}
              min={1}
              max={cfg.max}
              disabled={feedback === "win"}
              className={`flex-1 bg-input-background border rounded-xl px-4 py-3 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-violet-500/60 focus:ring-2 focus:ring-violet-500/20 transition-all font-mono text-center text-lg disabled:opacity-50 ${
                shake ? "animate-shake border-rose-500/50" : "border-violet-500/20"
              }`}
            />
            <button
              onClick={handleGuess}
              disabled={feedback === "win"}
              className="px-5 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 disabled:opacity-50 text-white font-semibold transition-all shadow-lg shadow-violet-600/20 active:scale-95"
            >
              <Target className="w-5 h-5" />
            </button>
          </div>
          {inputError && <p className="mt-2 text-xs text-rose-400 text-center">{inputError}</p>}

          {attempts > 0 && (
            <div className="mt-4">
              <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
                <span>Attempt pressure</span>
                <span>{Math.round(progressPct)}%</span>
              </div>
              <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${cfg.color}`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {history.length > 0 && (
          <div className="bg-card/40 backdrop-blur-sm border border-violet-500/10 rounded-2xl p-4">
            <div className="text-xs text-muted-foreground mb-3 font-medium">Guess History</div>
            <div className="space-y-1.5">
              {history.map((h, i) => (
                <div key={i} className="flex items-center justify-between">
                  <span className="font-mono text-sm text-white">{h.val}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${h.hint === "high" ? "bg-rose-500/15 text-rose-400" : "bg-blue-500/15 text-blue-400"}`}>
                    {h.hint === "high" ? "↓ Too high" : "↑ Too low"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function WinScreen({
  username,
  difficulty,
  attempts,
  onPlayAgain,
  onLeaderboard,
}: {
  username: string;
  difficulty: Difficulty;
  attempts: number;
  onPlayAgain: () => void;
  onLeaderboard: () => void;
}) {
  const cfg = DIFFICULTY_CONFIG[difficulty];
  const score = attempts * cfg.multiplier;
  const [copied, setCopied] = useState(false);
  const [showShare, setShowShare] = useState(false);

  const shareText = `🎯 I guessed the number in ${attempts} attempt${attempts !== 1 ? "s" : ""} on NumQuest! (${cfg.label} mode, score: ${score})\nCan you beat me? Play at numquest.app`;

  const handleCopy = () => {
    navigator.clipboard.writeText(shareText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const getRating = () => {
    const ratio = attempts / cfg.max;
    if (ratio <= 0.1) return { label: "Legendary", emoji: "🏆", color: "text-amber-400" };
    if (ratio <= 0.2) return { label: "Excellent", emoji: "⚡", color: "text-violet-400" };
    if (ratio <= 0.35) return { label: "Great",    emoji: "🎯", color: "text-blue-400" };
    return                { label: "Completed",  emoji: "✅", color: "text-emerald-400" };
  };
  const rating = getRating();

  return (
    <div className="min-h-screen flex items-center justify-center px-4 relative">
      <GlowOrb className="w-96 h-96 bg-violet-600/25 -top-10 left-1/2 -translate-x-1/2" />
      <div className="relative z-10 max-w-md w-full text-center">
        <div className="mb-2 text-5xl">{rating.emoji}</div>
        <div className={`text-sm font-semibold mb-2 ${rating.color}`}>{rating.label}</div>
        <h2 className="font-display font-black text-4xl text-white mb-1">You got it!</h2>
        <p className="text-muted-foreground text-sm mb-8">
          <span className="text-violet-300 font-semibold">{username}</span> guessed correctly
        </p>

        <div className="bg-card/70 backdrop-blur-xl border border-violet-500/20 rounded-2xl p-6 shadow-2xl shadow-black/50 mb-4">
          <div className="grid grid-cols-3 gap-4 mb-6">
            {[
              { label: "Attempts", val: attempts, mono: true },
              { label: "Difficulty", val: cfg.label, mono: false },
              { label: "Score", val: score, mono: true },
            ].map(({ label, val, mono }) => (
              <div key={label} className="bg-muted/50 rounded-xl p-3">
                <div className={`text-2xl font-bold text-white mb-0.5 ${mono ? "font-mono" : "font-display"}`}>{val}</div>
                <div className="text-[10px] text-muted-foreground uppercase tracking-wider">{label}</div>
              </div>
            ))}
          </div>
          <div className="text-xs text-muted-foreground mb-4">Score = attempts × {cfg.multiplier}× ({cfg.label}) — lower is better</div>

          <div className="space-y-2">
            <button
              onClick={onLeaderboard}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white font-semibold flex items-center justify-center gap-2 transition-all shadow-lg shadow-violet-600/30 active:scale-95"
            >
              <Trophy className="w-4 h-4" /> View Leaderboard
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={onPlayAgain}
                className="py-3 rounded-xl border border-violet-500/30 bg-violet-500/10 hover:bg-violet-500/20 text-violet-300 font-medium flex items-center justify-center gap-2 transition-all active:scale-95 text-sm"
              >
                <RotateCcw className="w-4 h-4" /> Play Again
              </button>
              <button
                onClick={() => setShowShare(true)}
                className="py-3 rounded-xl border border-blue-500/30 bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 font-medium flex items-center justify-center gap-2 transition-all active:scale-95 text-sm"
              >
                <Share2 className="w-4 h-4" /> Share
              </button>
            </div>
          </div>
        </div>

        {showShare && (
          <div className="bg-card/70 backdrop-blur-xl border border-blue-500/20 rounded-2xl p-4 text-left">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-blue-300">Share your result</span>
              <button onClick={() => setShowShare(false)} className="text-muted-foreground hover:text-foreground">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-muted/50 rounded-xl p-3 text-xs text-foreground font-mono leading-relaxed mb-3 select-all">
              {shareText}
            </div>
            <div className="flex gap-2">
              <button onClick={handleCopy} className="flex-1 py-2 rounded-lg bg-blue-500/20 border border-blue-500/30 text-blue-300 text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-blue-500/30 transition-all">
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Copied!" : "Copy text"}
              </button>
              <a
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2 rounded-lg bg-sky-500/20 border border-sky-500/30 text-sky-300 text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-sky-500/30 transition-all"
              >
                Share on X
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function LeaderboardScreen({
  entries,
  onPlayAgain,
  syncStatus,
  lastSynced,
  onRefresh,
}: {
  entries: LeaderboardEntry[];
  onPlayAgain: () => void;
  syncStatus: "loading" | "live" | "offline";
  lastSynced: Date | null;
  onRefresh: () => void;
}) {
  const [filter, setFilter] = useState<Difficulty | "all">("all");

  const filtered = entries
    .filter((e) => filter === "all" || e.difficulty === filter)
    .sort((a, b) => a.score - b.score || b.difficulty.localeCompare(a.difficulty) || a.timestamp.getTime() - b.timestamp.getTime())
    .slice(0, 20);

  return (
    <div className="min-h-screen px-4 pt-20 pb-16 relative">
      <GlowOrb className="w-72 h-72 bg-amber-600/10 top-10 right-0" />
      <div className="relative z-10 max-w-2xl mx-auto">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-300 text-xs font-medium mb-4">
            <Trophy className="w-3 h-3" /> Global Leaderboard
          </div>
          <h2 className="font-display font-black text-4xl text-white mb-3">Top Players</h2>
          <div className="flex items-center justify-center gap-2 text-xs">
            {syncStatus === "offline" ? (
              <span className="inline-flex items-center gap-1.5 text-rose-400">
                <WifiOff className="w-3 h-3" /> Offline — showing cached scores
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <span className="relative flex h-2 w-2">
                  <span className={`absolute inline-flex h-full w-full rounded-full bg-emerald-400 ${syncStatus === "live" ? "animate-ping" : ""} opacity-60`} />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                </span>
                Live{lastSynced ? ` · synced ${formatDate(lastSynced)}` : ""}
              </span>
            )}
            <button
              onClick={onRefresh}
              className="ml-1 p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors"
              title="Refresh now"
            >
              <RefreshCw className={`w-3 h-3 ${syncStatus === "loading" ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        <div className="flex gap-2 mb-6 bg-card/40 border border-violet-500/10 rounded-xl p-1">
          {(["all", "easy", "medium", "hard"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all ${
                filter === f
                  ? f === "all"
                    ? "bg-violet-600 text-white shadow-lg shadow-violet-600/30"
                    : f === "easy"
                    ? "bg-emerald-600 text-white"
                    : f === "medium"
                    ? "bg-amber-600 text-white"
                    : "bg-rose-600 text-white"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>

        <div className="bg-card/60 backdrop-blur-xl border border-violet-500/15 rounded-2xl overflow-hidden shadow-2xl shadow-black/50 mb-6">
          <div className="grid grid-cols-[2rem_1fr_auto_auto_auto] gap-x-4 px-4 py-3 border-b border-violet-500/10 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
            <span>#</span>
            <span>Player</span>
            <span className="text-center">Diff</span>
            <span className="text-center">Tries</span>
            <span className="text-right">Score</span>
          </div>
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground text-sm">
              {entries.length === 0 ? "No games played yet — be the first on the board!" : "No entries for this difficulty yet"}
            </div>
          ) : (
            filtered.map((entry, i) => {
              const cfg = DIFFICULTY_CONFIG[entry.difficulty];
              return (
                <div
                  key={entry.id}
                  className={`grid grid-cols-[2rem_1fr_auto_auto_auto] gap-x-4 px-4 py-3.5 items-center border-b border-violet-500/5 last:border-0 transition-colors hover:bg-white/[0.02] ${i < 3 ? "bg-white/[0.015]" : ""}`}
                >
                  <div className="flex items-center">{getRankIcon(i + 1)}</div>
                  <div>
                    <div className="font-semibold text-sm text-foreground flex items-center gap-1.5">
                      {entry.username}
                      {entry.pending && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/25" title="Not yet confirmed by the server">
                          syncing…
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-muted-foreground">{formatDate(entry.timestamp)}</div>
                  </div>
                  <div className="text-center">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold ${cfg.badge}`}>
                      {cfg.label}
                    </span>
                  </div>
                  <div className="text-center font-mono text-sm text-foreground">{entry.attempts}</div>
                  <div className="text-right font-mono text-sm font-bold text-violet-300">{entry.score}</div>
                </div>
              );
            })
          )}
        </div>

        <button
          onClick={onPlayAgain}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white font-semibold flex items-center justify-center gap-2 transition-all shadow-lg shadow-violet-600/30 active:scale-95"
        >
          <Target className="w-4 h-4" /> Play Now
        </button>
      </div>
    </div>
  );
}

function StatsScreen({ stats, username, onPlay }: { stats: PersonalStats; username: string; onPlay: () => void }) {
  const difficulties: Difficulty[] = ["easy", "medium", "hard"];

  return (
    <div className="min-h-screen px-4 pt-20 pb-16 relative">
      <GlowOrb className="w-72 h-72 bg-blue-600/10 top-10 left-0" />
      <div className="relative z-10 max-w-2xl mx-auto">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-blue-500/30 bg-blue-500/10 text-blue-300 text-xs font-medium mb-4">
            <BarChart3 className="w-3 h-3" /> Personal Stats
          </div>
          <h2 className="font-display font-black text-4xl text-white">
            {username ? `${username}'s Stats` : "Your Stats"}
          </h2>
        </div>

        {stats.totalGames === 0 ? (
          <div className="text-center py-16">
            <div className="text-4xl mb-4">🎮</div>
            <p className="text-muted-foreground mb-6">No games played yet. Start playing to see your stats!</p>
            <button onClick={onPlay} className="px-6 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-white font-semibold transition-all shadow-lg shadow-violet-600/30 hover:from-violet-500 hover:to-blue-500">
              Play First Game
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              {[
                { label: "Total Games", val: stats.totalGames, icon: <Target className="w-4 h-4" />, color: "text-violet-300" },
                { label: "Easy Wins",   val: stats.winsByDifficulty.easy,   icon: <Star className="w-4 h-4" />, color: "text-emerald-300" },
                { label: "Medium Wins", val: stats.winsByDifficulty.medium, icon: <Star className="w-4 h-4" />, color: "text-amber-300" },
                { label: "Hard Wins",   val: stats.winsByDifficulty.hard,   icon: <Star className="w-4 h-4" />, color: "text-rose-300" },
              ].map(({ label, val, icon, color }) => (
                <div key={label} className="bg-card/60 backdrop-blur-xl border border-violet-500/15 rounded-2xl p-4 text-center">
                  <div className={`flex justify-center mb-2 ${color}`}>{icon}</div>
                  <div className="font-mono text-2xl font-bold text-white">{val}</div>
                  <div className="text-[10px] text-muted-foreground mt-1">{label}</div>
                </div>
              ))}
            </div>

            <div className="bg-card/60 backdrop-blur-xl border border-violet-500/15 rounded-2xl p-5 mb-4">
              <h3 className="font-display font-bold text-white mb-4 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-violet-400" /> Performance by Difficulty
              </h3>
              <div className="space-y-4">
                {difficulties.map((d) => {
                  const cfg = DIFFICULTY_CONFIG[d];
                  const avg = d === "easy" ? stats.avgAttemptsEasy : d === "medium" ? stats.avgAttemptsMedium : stats.avgAttemptsHard;
                  const best = d === "easy" ? stats.bestScoreEasy : d === "medium" ? stats.bestScoreMedium : stats.bestScoreHard;
                  const pct = avg > 0 ? Math.min(100, (avg / cfg.max) * 100 * 3) : 0;
                  return (
                    <div key={d}>
                      <div className="flex justify-between items-center mb-1.5">
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${cfg.badge}`}>{cfg.label}</span>
                          <span className="text-xs text-muted-foreground">avg {avg > 0 ? avg.toFixed(1) : "—"} attempts</span>
                        </div>
                        <span className="text-xs text-muted-foreground font-mono">best score: {best > 0 ? best : "—"}</span>
                      </div>
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${cfg.color} transition-all duration-700`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              onClick={onPlay}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white font-semibold flex items-center justify-center gap-2 transition-all shadow-lg shadow-violet-600/30 active:scale-95"
            >
              <Target className="w-4 h-4" /> Keep Playing
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default function App() {
  const [screen, setScreen] = useState<Screen>("landing");
  const [username, setUsername] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [lastAttempts, setLastAttempts] = useState(0);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() => loadLeaderboard());
  const [syncStatus, setSyncStatus] = useState<"loading" | "live" | "offline">("loading");
  const [lastSynced, setLastSynced] = useState<Date | null>(null);
  const [stats, setStats] = useState<PersonalStats>(() => loadStats() ?? {
    totalGames: 0,
    avgAttemptsEasy: 0, avgAttemptsMedium: 0, avgAttemptsHard: 0,
    bestScoreEasy: 0, bestScoreMedium: 0, bestScoreHard: 0,
    winsByDifficulty: { easy: 0, medium: 0, hard: 0 },
  });

  // Pull the global leaderboard from the server. Falls back to whatever is
  // cached in localStorage if the request fails (offline, cold start, etc.)
  const refreshLeaderboard = useCallback(async () => {
    setSyncStatus((s) => (s === "offline" ? "loading" : "loading"));
    try {
      const remote = await fetchLeaderboard();
      const converted = remote.map(fromRemote);
      setLeaderboard((prev) => {
        const merged = mergeEntries(converted, prev);
        saveLeaderboard(merged);
        return merged;
      });
      setSyncStatus("live");
      setLastSynced(new Date());
    } catch (err) {
      console.log("Leaderboard fetch failed, using cached copy:", err);
      setSyncStatus("offline");
    }
  }, []);

  // Fetch once on load so the leaderboard is warm before the player ever
  // asks for it, then keep polling for "real time" updates while it's open.
  useEffect(() => {
    refreshLeaderboard();
  }, [refreshLeaderboard]);

  useEffect(() => {
    if (screen !== "leaderboard") return;
    refreshLeaderboard();
    const interval = setInterval(refreshLeaderboard, 4000);
    return () => clearInterval(interval);
  }, [screen, refreshLeaderboard]);

  const handleStart = (name: string) => {
    setUsername(name);
    setScreen("difficulty");
  };

  const handleDifficulty = (d: Difficulty) => {
    setDifficulty(d);
    setScreen("game");
  };

  const handleWin = (attempts: number) => {
    setLastAttempts(attempts);
    const cfg = DIFFICULTY_CONFIG[difficulty];
    const score = attempts * cfg.multiplier;

    // Show the result immediately with a temporary id, then swap it out for
    // the server's confirmed entry (or leave it marked "pending" if the
    // submission fails, so it isn't lost and still shows up locally).
    const tempEntry: LeaderboardEntry = {
      id: `local-${Date.now()}`,
      username,
      difficulty,
      attempts,
      rangeMax: cfg.max,
      score,
      timestamp: new Date(),
      pending: true,
    };
    setLeaderboard((prev) => {
      const updated = [...prev, tempEntry];
      saveLeaderboard(updated);
      return updated;
    });

    submitScore({ username, difficulty, attempts, rangeMax: cfg.max, score })
      .then((remoteEntry) => {
        const confirmed = fromRemote(remoteEntry);
        setLeaderboard((prev) => {
          const updated = prev.map((e) => (e.id === tempEntry.id ? confirmed : e));
          saveLeaderboard(updated);
          return updated;
        });
        setSyncStatus("live");
        setLastSynced(new Date());
      })
      .catch((err) => {
        console.log("Score submission failed, keeping it local only:", err);
        setSyncStatus("offline");
      });

    setStats((prev) => {
      const wins = { ...prev.winsByDifficulty, [difficulty]: prev.winsByDifficulty[difficulty] + 1 };
      const totalGames = prev.totalGames + 1;
      const avgKey = `avgAttempts${difficulty.charAt(0).toUpperCase() + difficulty.slice(1)}` as keyof PersonalStats;
      const bestKey = `bestScore${difficulty.charAt(0).toUpperCase() + difficulty.slice(1)}` as keyof PersonalStats;
      const prevAvg = (prev[avgKey] as number) || 0;
      const prevWins = prev.winsByDifficulty[difficulty];
      const newAvg = prevWins === 0 ? attempts : (prevAvg * prevWins + attempts) / (prevWins + 1);
      const prevBest = (prev[bestKey] as number) || 0;
      const newBest = prevBest === 0 ? score : Math.min(prevBest, score);
      const next = { ...prev, totalGames, winsByDifficulty: wins, [avgKey]: newAvg, [bestKey]: newBest };
      saveStats(next);
      return next;
    });

    setScreen("win");
  };

  const handlePlayAgain = () => setScreen("difficulty");

  const navigate = (s: Screen) => {
    if ((s === "leaderboard" || s === "stats") && !username) return;
    setScreen(s);
  };

  return (
    <>
      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0); opacity: 0.3; }
          50% { transform: translateY(-10px); opacity: 0.8; }
        }
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-6px); }
          40% { transform: translateX(6px); }
          60% { transform: translateX(-4px); }
          80% { transform: translateX(4px); }
        }
        .animate-shake { animation: shake 0.4s ease; }
        .font-display { font-family: 'Outfit', sans-serif; }
        .font-mono { font-family: 'JetBrains Mono', monospace; }
        * { scrollbar-width: none; }
        *::-webkit-scrollbar { display: none; }
      `}</style>
      <div style={{ fontFamily: "'Inter', sans-serif" }}>
        {screen !== "landing" && (
          <NavBar screen={screen} onNavigate={navigate} username={username} />
        )}
        {screen === "landing" && <LandingScreen onStart={handleStart} />}
        {screen === "difficulty" && <DifficultyScreen username={username} onSelect={handleDifficulty} />}
        {screen === "game" && (
          <GameScreen
            username={username}
            difficulty={difficulty}
            onWin={handleWin}
            onQuit={() => setScreen("difficulty")}
          />
        )}
        {screen === "win" && (
          <WinScreen
            username={username}
            difficulty={difficulty}
            attempts={lastAttempts}
            onPlayAgain={handlePlayAgain}
            onLeaderboard={() => setScreen("leaderboard")}
          />
        )}
        {screen === "leaderboard" && (
          <LeaderboardScreen
            entries={leaderboard}
            onPlayAgain={() => setScreen("difficulty")}
            syncStatus={syncStatus}
            lastSynced={lastSynced}
            onRefresh={refreshLeaderboard}
          />
        )}
        {screen === "stats" && (
          <StatsScreen stats={stats} username={username} onPlay={() => setScreen("difficulty")} />
        )}
      </div>
    </>
  );
}
