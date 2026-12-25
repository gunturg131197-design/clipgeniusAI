// Downloads/updates yt-dlp into ./bin so platform URLs (YouTube, TikTok, etc.)
// can be processed without a global install.
// Usage: npm run ytdlp:update
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";

const assets = {
  win32: "yt-dlp.exe",
  linux: "yt-dlp_linux",
  darwin: "yt-dlp_macos",
};
const asset = assets[process.platform];
if (!asset) {
  console.error(`Unsupported platform: ${process.platform}`);
  process.exit(1);
}

const target = path.resolve("bin", process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp");
await fsp.mkdir(path.dirname(target), { recursive: true });

const response = await fetch(`https://github.com/yt-dlp/yt-dlp/releases/latest/download/${asset}`, {
  redirect: "follow",
});
if (!response.ok || !response.body) {
  console.error(`Download failed: HTTP ${response.status}`);
  process.exit(1);
}
const buffer = Buffer.from(await response.arrayBuffer());
await fsp.writeFile(target, buffer);
if (process.platform !== "win32") await fsp.chmod(target, 0o755);
console.log(`yt-dlp updated at ${target} (${(buffer.length / 1024 / 1024).toFixed(1)} MB)`);

try {
  const version = execFileSync(target, ["--version"]).toString().trim();
  console.log(`version: ${version}`);
} catch {
  console.warn("Binary downloaded but could not be executed. Check platform permissions.");
}
