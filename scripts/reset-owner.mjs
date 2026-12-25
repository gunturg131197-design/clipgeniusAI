// Resets the single owner's password when locked out.
// Usage: npm run owner:reset -- NewPassword123
// Stop the server first so the database file is not locked (Windows).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";

const password = process.argv[2];
if (!password || password.length < 8 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
  console.error("Usage: npm run owner:reset -- <password>\nPassword must be ≥8 chars and contain a letter and a number.");
  process.exit(1);
}

const dataDir = path.resolve(process.env.DATA_DIR || "./data");
const dbPath = path.join(dataDir, "clipgenius.db");
if (!fs.existsSync(dbPath)) {
  console.error(`Database not found at ${dbPath}. Open the app and complete /setup first.`);
  process.exit(1);
}

const db = new DatabaseSync(dbPath);
const user = db.prepare("SELECT id, email FROM users ORDER BY created_at ASC LIMIT 1").get();
if (!user) {
  console.error("No owner account yet. Open the app and complete /setup.");
  process.exit(1);
}

const salt = crypto.randomBytes(16);
const hash = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
const stored = `scrypt$16384$8$1$${salt.toString("hex")}$${hash.toString("hex")}`;

db.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").run(
  stored,
  new Date().toISOString(),
  user.id,
);
db.prepare("DELETE FROM sessions WHERE user_id = ?").run(user.id);
db.close();

console.log(`Password updated for ${user.email}. All sessions were revoked.`);
