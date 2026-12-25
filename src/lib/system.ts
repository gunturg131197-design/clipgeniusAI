import { cache } from "react";
import fsp from "node:fs/promises";
import path from "node:path";
import { appConfig, isAIConfigured } from "@/lib/config";
import { aiMode } from "@/lib/ai";
import { countQueuedJobs } from "@/lib/jobs/queue";
import { hasFfmpeg } from "@/lib/media/ffmpeg";
import { isYtDlpAvailable } from "@/lib/media/ytdlp";
import { storageRoot } from "@/lib/storage";

let ffmpegCache: { value: boolean; at: number } | null = null;

async function directorySize(dir: string, depth = 0): Promise<number> {
  if (depth > 5) return 0;
  let total = 0;
  try {
    const entries = await fsp.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const target = path.join(dir, entry.name);
      if (entry.isDirectory()) total += await directorySize(target, depth + 1);
      else if (entry.isFile()) {
        try {
          total += (await fsp.stat(target)).size;
        } catch {
          // ignore
        }
      }
    }
  } catch {
    // missing directory
  }
  return total;
}

export interface StorageInfo {
  usedBytes: number;
  dbBytes: number;
  diskTotalBytes: number;
  diskFreeBytes: number;
}

export const getStorageInfo = cache(async (): Promise<StorageInfo> => {
  const root = storageRoot();
  const usedBytes = await directorySize(root);
  const dbPath = path.isAbsolute(appConfig.dataDir)
    ? path.join(appConfig.dataDir, "clipgenius.db")
    : path.join(process.cwd(), appConfig.dataDir, "clipgenius.db");
  let dbBytes = 0;
  try {
    dbBytes = (await fsp.stat(dbPath)).size;
  } catch {
    // database not created yet
  }

  let diskTotalBytes = 0;
  let diskFreeBytes = 0;
  try {
    const stats = await fsp.statfs(root);
    diskTotalBytes = Number(stats.blocks) * Number(stats.bsize);
    diskFreeBytes = Number(stats.bavail) * Number(stats.bsize);
  } catch {
    // statfs is not available on every platform/filesystem
  }
  return { usedBytes, dbBytes, diskTotalBytes, diskFreeBytes };
});

export async function getSystemInfo() {
  if (!ffmpegCache || Date.now() - ffmpegCache.at > 60_000) {
    ffmpegCache = { value: await hasFfmpeg(), at: Date.now() };
  }
  const storage = await getStorageInfo();
  const ytdlpAvailable = await isYtDlpAvailable();
  return {
    nodeVersion: process.version,
    platform: process.platform,
    uptimeSeconds: Math.round(process.uptime()),
    ffmpegAvailable: ffmpegCache.value,
    ytdlpAvailable,
    ai: aiMode(),
    aiConfigured: isAIConfigured,
    chatModel: appConfig.ai.chatModel,
    whisperModel: appConfig.ai.whisperModel,
    queueDriver: appConfig.queueDriver,
    redisConfigured: Boolean(appConfig.redisUrl),
    storage,
    queuedJobs: countQueuedJobs(),
    storageDriver: appConfig.storage.driver,
  };
}

export type SystemInfo = Awaited<ReturnType<typeof getSystemInfo>>;

/** Optional live check against the configured OpenAI account. */
export async function checkOpenAIConnection(): Promise<{
  configured: boolean;
  ok: boolean;
  latencyMs: number | null;
  message: string;
}> {
  if (!appConfig.ai.openaiKey) {
    return {
      configured: false,
      ok: false,
      latencyMs: null,
      message:
        "OPENAI_API_KEY belum diatur. Aplikasi berjalan dalam mode demo AI; transkrip dan analisis sintetis, tetapi pemotongan video tetap nyata.",
    };
  }
  const started = Date.now();
  try {
    const response = await fetch(`${appConfig.ai.openaiBaseUrl}/models`, {
      headers: { Authorization: `Bearer ${appConfig.ai.openaiKey}` },
      signal: AbortSignal.timeout(15000),
    });
    const latencyMs = Date.now() - started;
    if (!response.ok) {
      const body = await response.text();
      return {
        configured: true,
        ok: false,
        latencyMs,
        message: `OpenAI menolak permintaan (HTTP ${response.status}): ${body.slice(0, 200)}`,
      };
    }
    return {
      configured: true,
      ok: true,
      latencyMs,
      message: `Koneksi OpenAI berhasil (${latencyMs} ms). Model analisis: ${appConfig.ai.chatModel}.`,
    };
  } catch (error) {
    return {
      configured: true,
      ok: false,
      latencyMs: Date.now() - started,
      message: error instanceof Error ? error.message : "Tidak dapat menghubungi OpenAI.",
    };
  }
}
