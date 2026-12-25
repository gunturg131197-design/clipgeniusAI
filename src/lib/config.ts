import type { AspectRatio, Locale } from "@/lib/types";

const env = process.env;

function bool(value: string | undefined, fallback = false) {
  if (value === undefined) return fallback;
  return ["1", "true", "yes", "on"].includes(value.toLowerCase());
}

export const appConfig = {
  name: "ClipGenius AI",
  slogan: "Ubah Satu Video Panjang Menjadi Puluhan Konten Pendek dengan Kecerdasan AI.",
  supportEmail: env.SUPPORT_EMAIL || "halo@clipgenius.ai",
  siteUrl: env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  defaultLocale: (env.NEXT_PUBLIC_DEFAULT_LOCALE as Locale) || "id",
  dataDir: env.DATA_DIR || "./data",
  storageDir: env.STORAGE_DIR || "./storage",
  ai: {
    openaiKey: env.OPENAI_API_KEY || "",
    openaiBaseUrl: env.OPENAI_BASE_URL || "https://api.openai.com/v1",
    chatModel: env.OPENAI_CHAT_MODEL || "gpt-4o-mini",
    whisperModel: env.OPENAI_WHISPER_MODEL || "whisper-1",
  },
  auth: {
    sessionCookie: "cg_session",
    sessionDays: 30,
  },
  storage: {
    driver: (env.STORAGE_DRIVER as "local" | "supabase") || "local",
    supabaseUrl: env.NEXT_PUBLIC_SUPABASE_URL || "",
    supabaseServiceKey: env.SUPABASE_SERVICE_ROLE_KEY || "",
    supabaseBucket: env.SUPABASE_STORAGE_BUCKET || "clipgenius",
  },
  limits: {
    maxUploadBytes: Number(env.MAX_UPLOAD_MB || 1024) * 1024 * 1024,
    allowedMime: ["video/mp4", "video/quicktime", "video/webm", "video/x-m4v"],
    allowedExtensions: [".mp4", ".mov", ".webm", ".m4v"],
  },
  queueDriver: (env.QUEUE_DRIVER as "inline" | "bullmq") || "inline",
  redisUrl: env.REDIS_URL || "",
} as const;

export const ASPECT_DIMENSIONS: Record<AspectRatio, { w: number; h: number }> = {
  "9:16": { w: 1080, h: 1920 },
  "1:1": { w: 1080, h: 1080 },
  "16:9": { w: 1920, h: 1080 },
};

export const RESOLUTIONS = ["720p", "1080p"] as const;
export type Resolution = (typeof RESOLUTIONS)[number];

export const MAX_RENDER_SECONDS = 300;

export const isAIConfigured = Boolean(appConfig.ai.openaiKey);
