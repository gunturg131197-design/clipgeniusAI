import { newId, nowIso, run } from "@/lib/db";
import type { ActivityEntry } from "@/lib/types";
import { all } from "@/lib/db";

export function logActivity(params: {
  userId: string;
  type: string;
  message: string;
  projectId?: string | null;
  metadata?: Record<string, unknown>;
}): void {
  run(
    `INSERT INTO activity_log (id, user_id, type, message, project_id, metadata, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    newId("act"),
    params.userId,
    params.type,
    params.message,
    params.projectId ?? null,
    params.metadata ? JSON.stringify(params.metadata) : null,
    nowIso(),
  );
}

export function listActivity(userId: string, limit = 12): ActivityEntry[] {
  return all<ActivityEntry>(
    "SELECT * FROM activity_log WHERE user_id = ? ORDER BY created_at DESC LIMIT ?",
    userId,
    limit,
  );
}
