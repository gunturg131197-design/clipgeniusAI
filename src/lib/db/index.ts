import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { appConfig } from "@/lib/config";
import { SCHEMA_SQL } from "@/lib/db/schema";

type Row = Record<string, unknown>;

interface DbGlobal {
  db?: DatabaseSync;
  initialized?: boolean;
}

const globalRef = globalThis as typeof globalThis & { __clipgeniusDb?: DbGlobal };
const holder: DbGlobal = (globalRef.__clipgeniusDb ??= {});

export class DbError extends Error {}

function resolveDbPath(): string {
  const dir = path.isAbsolute(appConfig.dataDir)
    ? appConfig.dataDir
    : path.join(process.cwd(), appConfig.dataDir);
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, "clipgenius.db");
}

export function getDb(): DatabaseSync {
  if (!holder.db) {
    const db = new DatabaseSync(resolveDbPath());
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec("PRAGMA foreign_keys = ON;");
    db.exec("PRAGMA busy_timeout = 5000;");
    db.exec(SCHEMA_SQL);
    holder.db = db;
    holder.initialized = true;
  }
  return holder.db;
}

/** Run a statement and return nothing. */
export function run(sql: string, ...params: unknown[]): void {
  getDb().prepare(sql).run(...(params as never[]));
}

/** Run a statement and return the changed row count. */
export function execute(sql: string, ...params: unknown[]): number {
  const result = getDb().prepare(sql).run(...(params as never[]));
  return Number(result.changes ?? 0);
}

/** Fetch a single row (or null). Returns a plain object for RSC serialization. */
export function get<T = Row>(sql: string, ...params: unknown[]): T | null {
  const row = getDb().prepare(sql).get(...(params as never[]));
  if (!row) return null;
  return { ...(row as Row) } as T;
}

/** Fetch all rows. Returns plain objects for RSC serialization. */
export function all<T = Row>(sql: string, ...params: unknown[]): T[] {
  const rows = getDb().prepare(sql).all(...(params as never[])) as Row[];
  return rows.map((row) => ({ ...row })) as T[];
}

/** Execute a function inside a write transaction. */
export function transaction<T>(fn: () => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE;");
  try {
    const result = fn();
    db.exec("COMMIT;");
    return result;
  } catch (error) {
    try {
      db.exec("ROLLBACK;");
    } catch {
      // ignore rollback failure
    }
    throw error;
  }
}

export function newId(prefix?: string): string {
  const id = crypto.randomUUID();
  return prefix ? `${prefix}_${id}` : id;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function jsonParse<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
