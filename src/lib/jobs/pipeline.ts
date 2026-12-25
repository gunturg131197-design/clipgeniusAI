import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { get, jsonParse, nowIso, run } from "@/lib/db";
import type {
  GeneratedClip,
  ProcessingJob,
  Project,
  SourceVideo,
  SubtitleSettings,
} from "@/lib/types";
import { getAIProvider } from "@/lib/ai";
import {
  createThumbnail,
  detectSilences,
  downloadToFile,
  extractAudioChunks,
  probeMedia,
  renderClip,
  resolutionFor,
  trimSilenceEdges,
} from "@/lib/media/ffmpeg";
import { downloadWithYtDlp, isYtDlpAvailable } from "@/lib/media/ytdlp";
import { buildAss, resolveSubtitleSettings } from "@/lib/media/subtitles";
import {
  getProject,
  getSourceVideo,
  getTranscript,
  saveMoments,
  saveTranscript,
  updateProject,
  updateSourceVideo,
} from "@/lib/repos/projects";
import { getClip, updateClip, upsertCaption } from "@/lib/repos/clips";
import { getDefaultBrandTemplate } from "@/lib/repos/brand";
import { absoluteStoragePath } from "@/lib/storage";
import { logActivity } from "@/lib/activity";
import type { JobProgressReporter } from "@/lib/jobs/queue";

function extensionFor(contentType: string, url: string): string {
  const clean = contentType.split(";")[0].trim().toLowerCase();
  if (clean.includes("webm")) return "webm";
  if (clean.includes("quicktime")) return "mov";
  if (clean.includes("mp4")) return "mp4";
  const ext = path.extname(new URL(url).pathname).toLowerCase();
  if ([".mp4", ".mov", ".webm", ".m4v"].includes(ext)) return ext.replace(".", "");
  return "mp4";
}

async function resolveSourceVideo(
  project: Project,
  source: SourceVideo,
  report: JobProgressReporter["progress"],
): Promise<{ relativePath: string; absolutePath: string; info: Awaited<ReturnType<typeof probeMedia>> }> {
  if (!source.storage_path && source.kind === "url" && source.source_url) {
    report(4, "Mengunduh sumber video dari tautan");
    const { assertPublicHttpUrl } = await import("@/lib/security/url");
    await assertPublicHttpUrl(source.source_url);
    const ytDlpAvailable = await isYtDlpAvailable();
    let relativePath: string;
    let absolutePath: string;
    if (ytDlpAvailable) {
      relativePath = `uploads/${project.user_id}/url-${source.id}.mp4`;
      absolutePath = absoluteStoragePath(relativePath);
      await downloadWithYtDlp(source.source_url, absolutePath, (percent) => {
        report(4 + percent * 0.04, `Mengunduh video ${percent.toFixed(0)}%`);
      });
    } else {
      let downloaded: { bytes: number; contentType: string };
      try {
        const directPath = `uploads/${project.user_id}/url-${source.id}.mp4`;
        absolutePath = absoluteStoragePath(directPath);
        downloaded = await downloadToFile(source.source_url, absolutePath);
        relativePath = directPath;
        const isVideo =
          downloaded.contentType.startsWith("video/") ||
          [".mp4", ".mov", ".webm", ".m4v"].includes(
            path.extname(new URL(source.source_url).pathname).toLowerCase(),
          );
        if (!isVideo) {
          await fsp.rm(absolutePath, { force: true });
          throw new Error(
            "Tautan ini bukan file video langsung. Untuk tautan YouTube/TikTok, pasang yt-dlp di server (YTDLP_PATH) dan pastikan Anda memiliki hak atas konten.",
          );
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        const safeToExpose = [
          "privat",
          "HTTP/HTTPS",
          "kredensial",
          "host",
          "tidak valid",
          "yt-dlp",
          "hak",
          "Unduhan video",
          "koneksi/DNS",
          "Gagal mengunduh",
        ].some((needle) => message.includes(needle));
        throw new Error(
          safeToExpose
            ? message
            : "Tidak dapat mengunduh tautan. Gunakan tautan file video langsung (.mp4/.mov/.webm) atau pasang yt-dlp untuk platform lain.",
        );
      }
    }
    report(8, "Memvalidasi video");
    const info = await probeMedia(absolutePath);
    updateSourceVideo(source.id, {
      storage_path: relativePath,
      status: "ready",
      duration_seconds: info.duration,
      width: info.width,
      height: info.height,
      fps: info.fps,
      has_audio: info.hasAudio ? 1 : 0,
      mime_type: source.mime_type || `video/${extensionFor("", source.source_url || "")}`,
      size_bytes: fs.statSync(absolutePath).size,
      error: null,
    });
    return { relativePath, absolutePath, info };
  }

  if (!source.storage_path) {
    throw new Error("Video sumber belum diunggah.");
  }
  const absolutePath = absoluteStoragePath(source.storage_path);
  if (!fs.existsSync(absolutePath)) {
    throw new Error("File video sumber tidak ditemukan di penyimpanan.");
  }
  const info = await probeMedia(absolutePath);
  updateSourceVideo(source.id, {
    status: "ready",
    duration_seconds: info.duration,
    width: info.width,
    height: info.height,
    fps: info.fps,
    has_audio: info.hasAudio ? 1 : 0,
  });
  return { relativePath: source.storage_path, absolutePath, info };
}

async function handleAnalyze(job: ProcessingJob, report: JobProgressReporter["progress"]) {
  if (!job.project_id) throw new Error("Job analisis tanpa proyek.");
  const project = getProject(job.user_id, job.project_id);
  if (!project) throw new Error("Proyek tidak ditemukan.");
  const source = getSourceVideo(project.id);
  if (!source) throw new Error("Sumber video belum tersedia.");

  report(3, "Memeriksa sumber video");
  let resolved: Awaited<ReturnType<typeof resolveSourceVideo>>;
  try {
    resolved = await resolveSourceVideo(project, source, report);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal menyiapkan sumber video.";
    updateSourceVideo(source.id, { status: "error", error: message.slice(0, 800) });
    throw error;
  }
  const { absolutePath, info } = resolved;

  if (info.duration < 3) {
    throw new Error("Durasi video terlalu pendek untuk dianalisis.");
  }
  if (!info.hasAudio) {
    throw new Error("Video tidak memiliki trek audio yang dapat dianalisis.");
  }

  report(10, "Menyiapkan thumbnail");
  const thumbRelative = `thumbs/${job.user_id}/${project.id}.jpg`;
  try {
    await createThumbnail(
      absolutePath,
      absoluteStoragePath(thumbRelative),
      Math.min(Math.max(1, info.duration * 0.12), 30),
    );
    updateProject(job.user_id, project.id, { thumbnail_path: thumbRelative });
  } catch (error) {
    console.warn("[analyze] thumbnail failed", error);
  }

  report(14, "Mengekstrak audio");
  const audioDir = absoluteStoragePath(`audio/${job.user_id}/${project.id}`);
  const chunks = await extractAudioChunks(absolutePath, audioDir, 600);
  if (chunks.length === 0) throw new Error("Gagal mengekstrak audio dari video.");

  const provider = getAIProvider();
  report(18, provider.demo ? "Menyiapkan transkrip demo" : "Transkripsi audio dengan Whisper");
  const transcriptResult = await provider.transcribe({
    audioPaths: chunks.map((chunk) => ({ path: chunk.path, start: chunk.start })),
    language: project.language,
    duration: info.duration,
    onProgress: (percent, stage) => report(18 + Math.round(percent * 0.32), stage),
  });

  let finalSegments = transcriptResult.segments;
  let finalFullText = transcriptResult.fullText;
  let providerLabel = transcriptResult.provider;

  if (
    project.subtitle_language &&
    !project.subtitle_language.startsWith(transcriptResult.language.slice(0, 2)) &&
    transcriptResult.segments.length > 0
  ) {
    report(52, `Menerjemahkan subtitle ke ${project.subtitle_language.toUpperCase()}`);
    try {
      const translated = await provider.translate({
        segments: transcriptResult.segments,
        targetLanguage: project.subtitle_language,
      });
      finalSegments = translated;
      finalFullText = translated.map((s) => s.text).join(" ");
      providerLabel = `${transcriptResult.provider}+translated`;
    } catch (error) {
      console.warn("[analyze] translation failed, keeping original", error);
    }
  }

  report(56, "Menyimpan transkrip");
  saveTranscript({
    projectId: project.id,
    userId: job.user_id,
    language: project.subtitle_language || transcriptResult.language,
    provider: providerLabel,
    fullText: finalFullText,
    segments: finalSegments,
    wordsAvailable: transcriptResult.wordsAvailable,
    speakers: transcriptResult.speakers,
  });

  report(64, provider.demo ? "Menganalisis momen (demo)" : "Menganalisis momen bersama AI");
  const targetPlatforms = jsonParse<string[]>(project.target_platforms, []);
  const moments = await provider.analyze({
    title: project.title,
    language: project.subtitle_language || project.language,
    duration: info.duration,
    segments: finalSegments,
    clipMinSeconds: project.clip_min_seconds,
    clipMaxSeconds: project.clip_max_seconds,
    requested: project.clips_requested,
    targetPlatforms,
  });
  if (moments.length === 0) {
    throw new Error("AI tidak menemukan momen yang memenuhi kriteria. Coba ubah durasi klip atau gunakan video lain.");
  }

  report(88, "Menyimpan rekomendasi klip");
  saveMoments(project.id, job.user_id, moments);

  report(94, "Menghitung jeda dan hening");
  let silenceCount = 0;
  try {
    const silences = await detectSilences(absolutePath);
    silenceCount = silences.length;
  } catch {
    // silence detection is optional
  }

  updateProject(job.user_id, project.id, { status: "ready" });
  logActivity({
    userId: job.user_id,
    type: "analysis_completed",
    message: `Analisis "${project.title}" selesai — ${moments.length} momen ditemukan`,
    projectId: project.id,
    metadata: { moments: moments.length, provider: providerLabel, demo: transcriptResult.demo },
  });

  return {
    moments: moments.length,
    duration: info.duration,
    transcriptProvider: providerLabel,
    demo: transcriptResult.demo,
    silences: silenceCount,
  };
}

async function handleRender(job: ProcessingJob, report: JobProgressReporter["progress"]) {
  const payload = jsonParse<Record<string, unknown>>(job.payload, {});
  const clipId = job.clip_id || String(payload.clipId || "");
  if (!clipId) throw new Error("Job render tanpa klip.");
  const clip = getClip(job.user_id, clipId);
  if (!clip) throw new Error("Klip tidak ditemukan.");
  const project = getProject(job.user_id, clip.project_id);
  if (!project) throw new Error("Proyek tidak ditemukan.");
  const source = getSourceVideo(project.id);
  if (!source?.storage_path) throw new Error("Video sumber tidak tersedia.");
  const sourcePath = absoluteStoragePath(source.storage_path);
  if (!fs.existsSync(sourcePath)) throw new Error("File video sumber hilang dari penyimpanan.");

  const resolution = payload.resolution === "720p" ? "720p" : "1080p";
  const framing = payload.framing === "fit" ? "fit" : "fill";
  const focusX = Number(payload.focusX ?? 0.5);
  const trimSilence = Boolean(payload.trimSilence);
  const mute = Boolean(payload.mute);
  const normalizeAudio = Boolean(payload.normalizeAudio);
  const subtitlesEnabled = payload.subtitlesEnabled !== false;

  report(4, "Menyiapkan transkrip klip");
  const bundle = getTranscript(project.id);
  let start = clip.start_seconds;
  let end = clip.end_seconds;
  let silences: { start: number; end: number }[] = [];
  if (trimSilence) {
    try {
      silences = await detectSilences(sourcePath);
      const trimmed = trimSilenceEdges(start, end, silences);
      start = trimmed.start;
      end = trimmed.end;
    } catch {
      // keep original boundaries
    }
  }

  const settingsRaw = jsonParse<Partial<SubtitleSettings>>(clip.subtitle_settings, {});
  const settings = resolveSubtitleSettings(settingsRaw.preset || "modern", settingsRaw);
  const segments = bundle?.segments ?? [];

  const logoRelative = payload.logoPath ? String(payload.logoPath) : null;
  let logoAbsolute: string | null = null;
  if (logoRelative) {
    const candidate = absoluteStoragePath(logoRelative);
    if (fs.existsSync(candidate)) logoAbsolute = candidate;
  }

  const aspect = clip.aspect_ratio;
  const { w, h } = resolutionFor(aspect, resolution);
  let assContent: string | null = null;
  if (subtitlesEnabled && segments.length > 0) {
    assContent = buildAss({
      aspect,
      settings,
      clipStart: start,
      clipEnd: end,
      segments,
      width: w,
      height: h,
    });
  }

  const exportPath = `renders/${job.user_id}/${clip.id}-${Date.now()}.mp4`;
  const outputPath = absoluteStoragePath(exportPath);

  report(8, "Merender video dengan FFmpeg");
  await renderClip({
    inputPath: sourcePath,
    outputPath,
    start,
    end,
    aspect,
    resolution,
    framing,
    focusX,
    assContent,
    mute,
    normalizeAudio,
    hasAudio: Boolean(source.has_audio),
    logoPath: logoAbsolute,
    onProgress: (percent) => report(8 + Math.round(percent * 0.78), "Merender video dengan FFmpeg"),
  });

  report(88, "Membuat thumbnail klip");
  const thumbRelative = `thumbs/${job.user_id}/${clip.id}.jpg`;
  try {
    await createThumbnail(outputPath, absoluteStoragePath(thumbRelative), Math.min(2, (end - start) / 2), 720);
  } catch (error) {
    console.warn("[render] thumbnail failed", error);
  }

  const size = fs.statSync(outputPath).size;
  const duration = Math.max(0.5, end - start);

  updateClip(job.user_id, clip.id, {
    status: "ready",
    start_seconds: start,
    end_seconds: end,
    storage_path: exportPath,
    thumbnail_path: thumbRelative,
  });

  logActivity({
    userId: job.user_id,
    type: "clip_rendered",
    message: `Klip "${clip.title}" selesai dirender`,
    projectId: project.id,
    metadata: { clipId: clip.id, resolution },
  });

  run("UPDATE projects SET updated_at = ? WHERE id = ?", nowIso(), project.id);

  return {
    clipId: clip.id,
    path: exportPath,
    sizeBytes: size,
    duration,
    resolution,
    start,
    end,
    silences: silences.length,
  };
}

async function handleCaptions(job: ProcessingJob, report: JobProgressReporter["progress"]) {
  const payload = jsonParse<Record<string, unknown>>(job.payload, {});
  const clipId = job.clip_id || String(payload.clipId || "");
  if (!clipId) throw new Error("Job caption tanpa klip.");
  const clip = getClip(job.user_id, clipId);
  if (!clip) throw new Error("Klip tidak ditemukan.");
  const project = getProject(job.user_id, clip.project_id);
  if (!project) throw new Error("Proyek tidak ditemukan.");
  const bundle = getTranscript(project.id);
  const transcriptText =
    bundle?.segments
      .filter((segment) => segment.end > clip.start_seconds && segment.start < clip.end_seconds)
      .map((segment) => segment.text)
      .join(" ")
      .trim() ||
    clip.caption_text ||
    clip.title;
  const kinds = Array.isArray(payload.kinds)
    ? (payload.kinds as string[])
    : ["instagram", "tiktok", "youtube_title", "hashtags"];
  const brandVoice =
    typeof payload.brandVoiceSample === "string" && payload.brandVoiceSample.trim()
      ? payload.brandVoiceSample
      : getDefaultBrandTemplate(job.user_id)?.brand_voice_sample ?? undefined;

  const provider = getAIProvider();
  report(25, provider.demo ? "Menyusun caption (demo)" : "Menyusun caption dengan AI");
  const result = await provider.captions({
    clipTitle: clip.title,
    transcript: transcriptText,
    language: project.subtitle_language || project.language,
    kinds: kinds as never,
    brandVoiceSample: brandVoice,
    tone: typeof payload.tone === "string" ? payload.tone : undefined,
    platforms: jsonParse<string[]>(project.target_platforms, []),
  });

  report(80, "Menyimpan caption");
  const entries = Object.entries(result.captions);
  for (const [kind, content] of entries) {
    if (!content) continue;
    upsertCaption({
      clipId: clip.id,
      userId: job.user_id,
      kind: kind as never,
      content,
      language: project.subtitle_language || project.language,
      provider: result.provider,
      brandVoiceUsed: Boolean(brandVoice),
    });
  }
  const primary = result.captions.instagram || result.captions.tiktok || entries[0]?.[1];
  if (primary) {
    updateClip(job.user_id, clip.id, { caption_text: primary });
  }
  logActivity({
    userId: job.user_id,
    type: "captions_generated",
    message: `Konten media sosial untuk "${clip.title}" dibuat`,
    projectId: project.id,
    metadata: { clipId: clip.id, kinds, demo: result.demo },
  });

  return { captions: entries.length, demo: result.demo, provider: result.provider };
}

export async function processJob(job: ProcessingJob, reporter: JobProgressReporter): Promise<unknown> {
  const report = reporter.progress;
  switch (job.type) {
    case "analyze":
      return handleAnalyze(job, report);
    case "render":
      return handleRender(job, report);
    case "captions":
      return handleCaptions(job, report);
    default:
      throw new Error(`Jenis job tidak dikenal: ${job.type}`);
  }
}
