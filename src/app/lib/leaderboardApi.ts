import { projectId, publicAnonKey } from "../../../utils/supabase/info";

const BASE_URL = `https://${projectId}.supabase.co/functions/v1/make-server-a368e811`;

export interface RemoteLeaderboardEntry {
  id: string;
  username: string;
  difficulty: "easy" | "medium" | "hard";
  attempts: number;
  rangeMax: number;
  score: number;
  timestamp: number; // epoch ms, as returned by the server
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${publicAnonKey}`,
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error ?? `Request failed (${res.status})`);
  }

  return res.json() as Promise<T>;
}

// Fetch every entry on the global leaderboard, newest scores included.
export async function fetchLeaderboard(): Promise<RemoteLeaderboardEntry[]> {
  const data = await request<{ entries: RemoteLeaderboardEntry[] }>("/leaderboard");
  return data.entries;
}

// Submit a finished game to the global leaderboard.
export async function submitScore(entry: {
  username: string;
  difficulty: "easy" | "medium" | "hard";
  attempts: number;
  rangeMax: number;
  score: number;
}): Promise<RemoteLeaderboardEntry> {
  const data = await request<{ entry: RemoteLeaderboardEntry }>("/leaderboard", {
    method: "POST",
    body: JSON.stringify(entry),
  });
  return data.entry;
}
