import { get, newId, nowIso, run, transaction } from "@/lib/db";
import { hashPassword, validatePasswordStrength } from "@/lib/auth/password";
import type { User } from "@/lib/types";

export function countOwners(): number {
  return get<{ count: number }>("SELECT COUNT(*) as count FROM users")?.count ?? 0;
}

export function isSetupRequired(): boolean {
  return countOwners() === 0;
}

export interface CreateOwnerParams {
  email: string;
  password: string;
  name: string;
  locale?: string;
}

/**
 * Creates the single owner account. Refuses to create a second account:
 * this application is intentionally single-owner.
 */
export function createOwner(params: CreateOwnerParams): User {
  if (countOwners() > 0) {
    throw new Error("OWNER_EXISTS");
  }
  const passwordError = validatePasswordStrength(params.password);
  if (passwordError) throw new Error(passwordError);

  const now = nowIso();
  const userId = newId("usr");
  transaction(() => {
    run(
      `INSERT INTO users (id, email, password_hash, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)`,
      userId,
      params.email.toLowerCase(),
      hashPassword(params.password),
      now,
      now,
    );
    run(
      `INSERT INTO profiles (user_id, full_name, locale, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)`,
      userId,
      params.name,
      params.locale ?? "id",
      now,
      now,
    );
    run(
      `INSERT INTO activity_log (id, user_id, type, message, created_at)
       VALUES (?, ?, 'account_created', ?, ?)`,
      newId("act"),
      userId,
      "Ruang kerja personal dibuat",
      now,
    );
  });
  return get<User>("SELECT * FROM users WHERE id = ?", userId)!;
}
