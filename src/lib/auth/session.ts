import { cookies, headers } from "next/headers";
import { cache } from "react";
import { appConfig } from "@/lib/config";
import { all, execute, get, newId, nowIso, run } from "@/lib/db";
import type { Profile, SessionInfo, User } from "@/lib/types";
import { sha256, randomToken } from "@/lib/auth/password";

interface SessionRow {
  session_id: string;
  user_id: string;
  expires_at: string;
}

export interface AuthContext {
  user: User;
  profile: Profile;
  sessionId: string;
}

function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: appConfig.auth.sessionDays * 24 * 60 * 60,
  };
}

export async function createSession(userId: string): Promise<string> {
  cleanupExpiredSessions();
  const token = randomToken(32);
  const id = newId("ses");
  const now = nowIso();
  const expires = new Date(Date.now() + appConfig.auth.sessionDays * 86400000).toISOString();
  let userAgent: string | null = null;
  let ip: string | null = null;
  try {
    const h = await headers();
    userAgent = h.get("user-agent")?.slice(0, 250) ?? null;
    ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  } catch {
    // headers not available (e.g. background jobs)
  }
  run(
    `INSERT INTO sessions (id, user_id, token_hash, user_agent, ip, expires_at, last_seen_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    userId,
    sha256(token),
    userAgent,
    ip,
    expires,
    now,
    now,
  );
  const store = await cookies();
  store.set(appConfig.auth.sessionCookie, `${id}.${token}`, sessionCookieOptions());
  return id;
}

export async function destroyCurrentSession(): Promise<void> {
  const store = await cookies();
  const raw = store.get(appConfig.auth.sessionCookie)?.value;
  if (raw) {
    const [id] = raw.split(".");
    if (id) execute("DELETE FROM sessions WHERE id = ?", id);
  }
  store.delete(appConfig.auth.sessionCookie);
}

async function readSession(): Promise<{ userId: string; sessionId: string } | null> {
  let raw: string | undefined;
  try {
    const store = await cookies();
    raw = store.get(appConfig.auth.sessionCookie)?.value;
  } catch {
    return null;
  }
  if (!raw) return null;
  const [id, token] = raw.split(".");
  if (!id || !token) return null;
  const row = get<SessionRow>(
    "SELECT id AS session_id, user_id, expires_at FROM sessions WHERE id = ? AND token_hash = ?",
    id,
    sha256(token),
  );
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    execute("DELETE FROM sessions WHERE id = ?", id);
    return null;
  }
  const seen = get<{ last_seen_at: string }>("SELECT last_seen_at FROM sessions WHERE id = ?", id);
  if (seen && Date.now() - new Date(seen.last_seen_at).getTime() > 3600000) {
    execute("UPDATE sessions SET last_seen_at = ? WHERE id = ?", nowIso(), id);
  }
  return { userId: row.user_id, sessionId: row.session_id };
}

export function getAuthContext(userId: string, sessionId = ""): AuthContext | null {
  const user = get<User>("SELECT * FROM users WHERE id = ?", userId);
  if (!user) return null;
  let profile = get<Profile>("SELECT * FROM profiles WHERE user_id = ?", userId);
  if (!profile) {
    const now = nowIso();
    run(
      `INSERT INTO profiles (user_id, full_name, locale, created_at, updated_at)
       VALUES (?, NULL, ?, ?, ?)`,
      userId,
      appConfig.defaultLocale,
      now,
      now,
    );
    profile = get<Profile>("SELECT * FROM profiles WHERE user_id = ?", userId);
  }
  return { user, profile: profile!, sessionId };
}

/** Cached per request so multiple server components share one query. */
export const getCurrentAuth = cache(async (): Promise<AuthContext | null> => {
  const session = await readSession();
  if (!session) return null;
  return getAuthContext(session.userId, session.sessionId);
});

export const getCurrentUser = cache(async (): Promise<User | null> => {
  const auth = await getCurrentAuth();
  return auth?.user ?? null;
});

export async function listSessions(userId: string, currentSessionId: string): Promise<SessionInfo[]> {
  const rows = all<{
    id: string;
    user_agent: string | null;
    ip: string | null;
    created_at: string;
    last_seen_at: string;
  }>(
    "SELECT id, user_agent, ip, created_at, last_seen_at FROM sessions WHERE user_id = ? AND expires_at > ? ORDER BY last_seen_at DESC",
    userId,
    nowIso(),
  );
  return rows.map((row) => ({ ...row, current: row.id === currentSessionId }));
}

export async function revokeSession(userId: string, sessionId: string): Promise<boolean> {
  const count = execute("DELETE FROM sessions WHERE id = ? AND user_id = ?", sessionId, userId);
  return count > 0;
}

export function cleanupExpiredSessions(): void {
  execute("DELETE FROM sessions WHERE expires_at < ?", nowIso());
}
