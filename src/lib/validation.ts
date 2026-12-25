import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .min(3, "Email wajib diisi.")
  .max(200)
  .email("Format email tidak valid.")
  .transform((v) => v.toLowerCase());

export const setupSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(80),
  email: emailSchema,
  password: z.string().min(8, "Kata sandi minimal 8 karakter.").max(128),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Kata sandi wajib diisi.").max(128),
});

export const profileSchema = z.object({
  fullName: z.string().trim().max(80).optional(),
  locale: z.enum(["id", "en"]).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, "Kata sandi baru minimal 8 karakter.").max(128),
});

export const aspectSchema = z.enum(["9:16", "1:1", "16:9"]);

export const platforms = ["tiktok", "instagram", "youtube", "linkedin", "x"] as const;

export const createProjectSchema = z.object({
  title: z.string().trim().min(2, "Nama proyek minimal 2 karakter.").max(120),
  description: z.string().trim().max(500).optional(),
  language: z.string().min(2).max(10).default("id"),
  subtitleLanguage: z.string().min(2).max(10).default("id"),
  aspectRatio: aspectSchema.default("9:16"),
  clipMinSeconds: z.coerce.number().min(10).max(180).default(20),
  clipMaxSeconds: z.coerce.number().min(15).max(300).default(60),
  clipsRequested: z.coerce.number().min(1).max(20).default(8),
  targetPlatforms: z.array(z.enum(platforms)).max(5).default(["tiktok", "instagram", "youtube"]),
  sourceType: z.enum(["upload", "url"]).default("upload"),
  sourceUrl: z.string().trim().url("URL tidak valid.").optional(),
  brandTemplateId: z.string().optional(),
}).refine((data) => data.clipMaxSeconds > data.clipMinSeconds, {
  message: "Durasi maksimum harus lebih besar dari durasi minimum.",
  path: ["clipMaxSeconds"],
});

export const updateProjectSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional(),
  aspectRatio: aspectSchema.optional(),
  clipMinSeconds: z.coerce.number().min(10).max(180).optional(),
  clipMaxSeconds: z.coerce.number().min(15).max(300).optional(),
  clipsRequested: z.coerce.number().min(1).max(20).optional(),
  targetPlatforms: z.array(z.enum(platforms)).max(5).optional(),
});

export const subtitleSettingsSchema = z.object({
  preset: z.string().min(1).max(32).default("modern"),
  font: z.string().min(1).max(64).default("Arial"),
  fontSize: z.coerce.number().min(20).max(120).default(54),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#FFFFFF"),
  highlightColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#A78BFA"),
  outlineColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#000000"),
  position: z.enum(["top", "middle", "bottom"]).default("bottom"),
  bold: z.boolean().default(true),
  uppercase: z.boolean().default(false),
  animation: z.enum(["none", "fade", "pop", "karaoke"]).default("fade"),
  background: z.boolean().default(false),
  maxWordsPerLine: z.coerce.number().min(1).max(10).default(4),
  overrides: z.record(z.string(), z.string().max(500)).optional(),
});

export const updateClipSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  startSeconds: z.coerce.number().min(0).optional(),
  endSeconds: z.coerce.number().min(0).optional(),
  aspectRatio: aspectSchema.optional(),
  subtitleSettings: subtitleSettingsSchema.partial().optional(),
  captionText: z.string().max(500).optional(),
});

export const generateCaptionsSchema = z.object({
  kinds: z
    .array(
      z.enum([
        "instagram",
        "tiktok",
        "youtube_title",
        "youtube_description",
        "linkedin",
        "x_thread",
        "summary",
        "quote",
        "hashtags",
      ]),
    )
    .min(1)
    .max(9)
    .default(["instagram", "tiktok", "youtube_title", "hashtags"]),
  brandVoiceSample: z.string().max(4000).optional(),
  tone: z.string().max(120).optional(),
});

export const brandTemplateSchema = z.object({
  name: z.string().trim().min(2, "Nama template minimal 2 karakter.").max(80),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#7C3AED"),
  secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#4F46E5"),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#2563EB"),
  fontFamily: z.string().min(1).max(64).default("Arial"),
  subtitlePreset: z.string().min(1).max(32).default("modern"),
  brandVoiceSample: z.string().max(4000).optional(),
  isDefault: z.boolean().optional(),
});

export const socialPostSchema = z.object({
  clipId: z.string().min(1),
  platform: z.enum(["tiktok", "instagram", "youtube", "linkedin", "x"]),
  caption: z.string().min(1).max(3000),
  hashtags: z.string().max(500).optional(),
  status: z.enum(["draft", "scheduled", "published"]).default("draft"),
  scheduledFor: z.string().optional(),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type SubtitleSettingsInput = z.infer<typeof subtitleSettingsSchema>;
