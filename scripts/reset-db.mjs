// Deletes the local SQLite database and (optionally) generated storage files.
// Usage: node scripts/reset-db.mjs [--with-files]
import fs from "node:fs";
import path from "node:path";

const withFiles = process.argv.includes("--with-files");
const dataDir = process.env.DATA_DIR || "./data";
const storageDir = process.env.STORAGE_DIR || "./storage";

const dbFiles = ["clipgenius.db", "clipgenius.db-wal", "clipgenius.db-shm"];
for (const file of dbFiles) {
  const target = path.resolve(dataDir, file);
  if (fs.existsSync(target)) {
    fs.rmSync(target, { force: true });
    console.log(`removed ${target}`);
  }
}

if (withFiles) {
  const storage = path.resolve(storageDir);
  if (fs.existsSync(storage)) {
    for (const entry of fs.readdirSync(storage)) {
      if (entry === "outbox") continue;
      fs.rmSync(path.join(storage, entry), { recursive: true, force: true });
      console.log(`removed storage/${entry}`);
    }
  }
}

console.log("Database reset. The owner account can be created again from /setup.");
