import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { AspectRatio } from "@/lib/types";
import { appConfig } from "@/lib/config";

const localRequire = createRequire(import.meta.url);

function bundledPath(pkg: "ffmpeg-static" | "ffprobe-static"): string | null {
  const candidates: string[] = [];
  try {
    if (pkg === "ffmpeg-static") {
      const resolved = localRequire(pkg) as unknown;
      if (typeof resolved === "string") candidates.push(resolved);
    } else {
      const resolved = localRequire(pkg) as { path?: string } | string;
      if (typeof resolved === "string") candidates.push(resolved);
      else if (resolved?.path) candidates.push(resolved.path);
    }
  } catch {
    // fall through to filesystem resolution
  }

  // Bundlers (Turbopack/webpack) may not preserve the package's own path
  // resolution at runtime, so resolve the binary directly from node_modules.
  const base = path.join(process.cwd(), "node_modules", pkg);
  if (pkg === "ffmpeg-static") {
    const exe = process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg";
    candidates.push(path.join(base, exe), path.join(base, "bin", exe));
  } else {
    const exe = process.platform === "win32" ? "ffprobe.exe" : "ffprobe";
    candidates.push(
      path.join(base, "bin", process.platform, process.arch, exe),
      path.join(base, "bin", process.platform, exe),
      path.join(base, exe),
    );
  }

  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) return candidate;
  }
  return null;
}

export function getFfmpegPath(): string {
  const envPath = process.env.FFMPEG_PATH;
  if (envPath && fs.existsSync(envPath)) return envPath;
  const bundled = bundledPath("ffmpeg-static");
  if (bundled && fs.existsSync(bundled)) return bundled;
  return "ffmpeg";
}

export function getFfprobePath(): string {
  const envPath = process.env.FFPROBE_PATH;
  if (envPath && fs.existsSync(envPath)) return envPath;
  const bundled = bundledPath("ffprobe-static");
  if (bundled && fs.existsSync(bundled)) return bundled;
  return "ffprobe";
}

export interface ProcessResult {
  code: number;
  stdout: string;
  stderr: string;
}

export function runProcess(
  bin: string,
  args: string[],
  options: {
    cwd?: string;
    timeoutMs?: number;
    onStdout?: (chunk: string) => void;
    onStderr?: (chunk: string) => void;
  } = {},
): Promise<ProcessResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, {
      cwd: options.cwd,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    const timer = options.timeoutMs
      ? setTimeout(() => {
          child.kill("SIGKILL");
          reject(new Error(`Proses ${path.basename(bin)} melebihi batas waktu.`));
        }, options.timeoutMs)
      : null;
    child.stdout?.on("data", (chunk) => {
      const text = chunk.toString();
      stdout += text;
      options.onStdout?.(text);
      if (stdout.length > 2_000_000) stdout = stdout.slice(-1_000_000);
    });
    child.stderr?.on("data", (chunk) => {
      const text = chunk.toString();
      stderr += text;
      options.onStderr?.(text);
      if (stderr.length > 200_000) stderr = stderr.slice(-100_000);
    });
    child.on("error", (error) => {
      if (timer) clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      if (timer) clearTimeout(timer);
      resolve({ code: code ?? -1, stdout, stderr });
    });
  });
}

export interface MediaInfo {
  duration: number;
  width: number;
  height: number;
  fps: number;
  hasAudio: boolean;
  videoCodec: string | null;
  audioCodec: string | null;
  sizeBytes: number;
  rotation: number;
}

export async function probeMedia(filePath: string): Promise<MediaInfo> {
  const result = await runProcess(getFfprobePath(), [
    "-v",
    "error",
    "-print_format",
    "json",
    "-show_format",
    "-show_streams",
    filePath,
  ]);
  if (result.code !== 0) {
    throw new Error(`Gagal membaca video: ${result.stderr.slice(0, 300) || "format tidak didukung"}`);
  }
  let parsed: {
    format?: { duration?: string; size?: string };
    streams?: Array<Record<string, unknown>>;
  };
  try {
    parsed = JSON.parse(result.stdout);
  } catch {
    throw new Error("Output ffprobe tidak dapat dibaca.");
  }
  const streams = parsed.streams ?? [];
  const video = streams.find((s) => s.codec_type === "video");
  const audio = streams.find((s) => s.codec_type === "audio");
  if (!video) throw new Error("File tidak memiliki aliran video yang valid.");
  const duration = Number(parsed.format?.duration ?? video.duration ?? 0);
  const sizeBytes = Number(parsed.format?.size ?? 0);
  let width = Number(video.width ?? 0);
  let height = Number(video.height ?? 0);
  let rotation = 0;
  const sideData = video.side_data_list as Array<{ rotation?: number }> | undefined;
  if (Array.isArray(sideData)) {
    for (const item of sideData) {
      if (typeof item.rotation === "number") rotation = item.rotation;
    }
  }
  const tags = video.tags as Record<string, string> | undefined;
  if (tags?.rotate) rotation = Number(tags.rotate) || rotation;
  if (Math.abs(rotation) % 180 === 90) {
    [width, height] = [height, width];
  }
  const [num, den] = String(video.r_frame_rate ?? "0/1").split("/").map(Number);
  const fps = den ? Math.round((num / den) * 100) / 100 : 0;
  return {
    duration,
    width,
    height,
    fps,
    hasAudio: Boolean(audio),
    videoCodec: (video.codec_name as string) ?? null,
    audioCodec: (audio?.codec_name as string) ?? null,
    sizeBytes,
    rotation,
  };
}

export interface AudioChunk {
  path: string;
  index: number;
  start: number;
}

/** Extract 16 kHz mono MP3 chunks, safe for Whisper's 25 MB request limit. */
export async function extractAudioChunks(
  inputPath: string,
  outputDir: string,
  chunkSeconds = 600,
): Promise<AudioChunk[]> {
  await fsp.mkdir(outputDir, { recursive: true });
  const pattern = path.join(outputDir, "chunk_%03d.mp3");
  const result = await runProcess(getFfmpegPath(), [
    "-y",
    "-hide_banner",
    "-loglevel",
    "error",
    "-i",
    inputPath,
    "-vn",
    "-ac",
    "1",
    "-ar",
    "16000",
    "-b:a",
    "48k",
    "-f",
    "segment",
    "-segment_time",
    String(chunkSeconds),
    "-reset_timestamps",
    "1",
    pattern,
  ]);
  if (result.code !== 0) {
    throw new Error(`Gagal mengekstrak audio: ${result.stderr.slice(0, 300)}`);
  }
  const files = (await fsp.readdir(outputDir))
    .filter((file) => file.startsWith("chunk_") && file.endsWith(".mp3"))
    .sort();
  return files.map((file, index) => ({
    path: path.join(outputDir, file),
    index,
    start: index * chunkSeconds,
  }));
}

export interface SilenceRange {
  start: number;
  end: number;
}

export async function detectSilences(inputPath: string, thresholdDb = -35): Promise<SilenceRange[]> {
  const result = await runProcess(getFfmpegPath(), [
    "-hide_banner",
    "-nostats",
    "-i",
    inputPath,
    "-af",
    `silencedetect=noise=${thresholdDb}dB:d=0.6`,
    "-f",
    "null",
    "-",
  ]);
  const ranges: SilenceRange[] = [];
  const regex = /silence_start: ([\d.]+)[\s\S]*?silence_end: ([\d.]+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(result.stderr))) {
    ranges.push({ start: Number(match[1]), end: Number(match[2]) });
  }
  return ranges;
}

/** Adjust clip boundaries inward when they start/end in silence. */
export function trimSilenceEdges(
  start: number,
  end: number,
  silences: SilenceRange[],
): { start: number; end: number } {
  let nextStart = start;
  let nextEnd = end;
  for (const silence of silences) {
    if (silence.start <= nextStart + 0.25 && silence.end > nextStart && silence.end < end - 1) {
      nextStart = silence.end;
    }
    if (silence.end >= nextEnd - 0.25 && silence.start < nextEnd && silence.start > nextStart + 1) {
      nextEnd = silence.start;
    }
  }
  if (nextEnd - nextStart < 3) return { start, end };
  return { start: nextStart, end: nextEnd };
}

export function resolutionFor(aspect: AspectRatio, resolution: "720p" | "1080p") {
  const tier = resolution === "1080p" ? 1080 : 720;
  if (aspect === "9:16") {
    return tier === 1080 ? { w: 1080, h: 1920 } : { w: 720, h: 1280 };
  }
  if (aspect === "1:1") {
    return { w: tier, h: tier };
  }
  return tier === 1080 ? { w: 1920, h: 1080 } : { w: 1280, h: 720 };
}

export interface RenderOptions {
  inputPath: string;
  outputPath: string;
  start: number;
  end: number;
  aspect: AspectRatio;
  resolution: "720p" | "1080p";
  framing?: "fill" | "fit";
  focusX?: number;
  assContent?: string | null;
  mute?: boolean;
  normalizeAudio?: boolean;
  hasAudio?: boolean;
  logoPath?: string | null;
  onProgress?: (percent: number) => void;
}
export async function renderClip(options: RenderOptions): Promise<void> {
  const {
    inputPath,
    outputPath,
    start,
    end,
    aspect,
    resolution,
    framing = "fill",
    focusX = 0.5,
    assContent,
    mute = false,
    normalizeAudio = false,
    logoPath = null,
    onProgress,
  } = options;
  const { w, h } = resolutionFor(aspect, resolution);
  const duration = Math.max(0.5, end - start);
  const workDir = path.dirname(outputPath);
  await fsp.mkdir(workDir, { recursive: true });

  const filters: string[] = [];
  if (framing === "fit") {
    filters.push(
      `split=2[__bg][__fg]`,
      `[__bg]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},gblur=sigma=28[__bg2]`,
      `[__fg]scale=${w}:${h}:force_original_aspect_ratio=decrease[__fg2]`,
      `[__bg2][__fg2]overlay=(W-w)/2:(H-h)/2[__fit]`,
    );
    filters.push(`[__fit]setsar=1[__sized]`);
  } else {
    const fx = Math.min(1, Math.max(0, focusX)).toFixed(3);
    filters.push(
      `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}:(iw-${w})*${fx}:(ih-${h})/2,setsar=1[__sized]`,
    );
  }

  let chain = `[__sized]`;
  if (assContent) {
    await fsp.writeFile(path.join(workDir, "subs.ass"), assContent, "utf8");
    chain += `subtitles=filename=subs.ass`;
  } else {
    chain += `null`;
  }
  const fadeDuration = Math.max(0.08, Math.min(0.3, duration / 12));
  const fadeFilter = `fade=t=in:st=0:d=${fadeDuration.toFixed(2)},fade=t=out:st=${Math.max(0, duration - fadeDuration).toFixed(2)}:d=${fadeDuration.toFixed(2)}`;

  if (logoPath) {
    chain += `[vbase]`;
    filters.push(chain);
    const logoWidth = Math.round(w * 0.13);
    const margin = Math.round(w * 0.045);
    filters.push(`[1:v]scale=${logoWidth}:-2[logo]`);
    filters.push(`[vbase][logo]overlay=W-w-${margin}:${margin}[vpre]`);
    filters.push(`[vpre]${fadeFilter}[vout]`);
  } else {
    chain += `,${fadeFilter}[vout]`;
    filters.push(chain);
  }

  const args: string[] = [
    "-y",
    "-hide_banner",
    "-nostats",
    "-loglevel",
    "error",
    "-ss",
    start.toFixed(3),
    "-t",
    duration.toFixed(3),
    "-i",
    inputPath,
  ];

  if (logoPath) {
    args.push("-i", logoPath);
  }

  let audioOut = false;
  if (!mute && options.hasAudio !== false) {
    audioOut = true;
    const audioFade = `afade=t=in:st=0:d=${fadeDuration.toFixed(2)},afade=t=out:st=${Math.max(0, duration - fadeDuration).toFixed(2)}:d=${fadeDuration.toFixed(2)}`;
    if (normalizeAudio) {
      filters.push(`[0:a]loudnorm=I=-16:TP=-1.5:LRA=11,${audioFade}[aout]`);
    } else {
      filters.push(`[0:a]anull,${audioFade}[aout]`);
    }
  }

  args.push("-filter_complex", filters.join(";"), "-map", "[vout]");
  if (audioOut) args.push("-map", "[aout]");

  args.push(
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "21",
    "-profile:v",
    "high",
    "-level",
    "4.2",
    "-pix_fmt",
    "yuv420p",
    "-r",
    "30",
    "-c:a",
    "aac",
    "-b:a",
    "160k",
    "-ar",
    "48000",
    "-ac",
    "2",
    "-movflags",
    "+faststart",
    "-progress",
    "pipe:1",
    "-nostats",
    outputPath,
  );

  await new Promise<void>((resolve, reject) => {
    const child = spawn(getFfmpegPath(), args, {
      cwd: workDir,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stderr = "";
    let stdoutBuffer = "";
    child.stdout?.on("data", (chunk) => {
      stdoutBuffer += chunk.toString();
      const lines = stdoutBuffer.split(/\r?\n/);
      stdoutBuffer = lines.pop() ?? "";
      for (const line of lines) {
        const [key, value] = line.split("=");
        if (key === "out_time_us" || key === "out_time_ms") {
          const seconds = Number(value) / 1_000_000;
          if (Number.isFinite(seconds) && onProgress) {
            onProgress(Math.min(99, Math.max(0, (seconds / duration) * 100)));
          }
        }
      }
    });
    child.stderr?.on("data", (chunk) => {
      stderr += chunk.toString();
      if (stderr.length > 100_000) stderr = stderr.slice(-50_000);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        onProgress?.(100);
        resolve();
      } else {
        reject(new Error(`FFmpeg gagal (${code}): ${stderr.slice(-800) || "tanpa detail"}`));
      }
    });
  });
}

export async function createThumbnail(
  inputPath: string,
  outputPath: string,
  atSeconds: number,
  width = 640,
): Promise<void> {
  await fsp.mkdir(path.dirname(outputPath), { recursive: true });
  const result = await runProcess(getFfmpegPath(), [
    "-y",
    "-hide_banner",
    "-loglevel",
    "error",
    "-ss",
    Math.max(0, atSeconds).toFixed(3),
    "-i",
    inputPath,
    "-frames:v",
    "1",
    "-vf",
    `scale=${width}:-2`,
    "-q:v",
    "3",
    outputPath,
  ]);
  if (result.code !== 0) {
    throw new Error(`Gagal membuat thumbnail: ${result.stderr.slice(0, 300)}`);
  }
}

export async function extractAudioFile(
  inputPath: string,
  outputPath: string,
): Promise<void> {
  await fsp.mkdir(path.dirname(outputPath), { recursive: true });
  const result = await runProcess(getFfmpegPath(), [
    "-y",
    "-hide_banner",
    "-loglevel",
    "error",
    "-i",
    inputPath,
    "-vn",
    "-ac",
    "1",
    "-ar",
    "16000",
    "-b:a",
    "64k",
    outputPath,
  ]);
  if (result.code !== 0) {
    throw new Error(`Gagal mengekstrak audio: ${result.stderr.slice(0, 300)}`);
  }
}

export async function downloadToFile(
  url: string,
  destination: string,
  maxBytes = appConfig.limits.maxUploadBytes,
): Promise<{ bytes: number; contentType: string }> {
  const { assertPublicHttpUrl } = await import("@/lib/security/url");
  await assertPublicHttpUrl(url);
  const response = await fetch(url, {
    redirect: "follow",
    headers: { "user-agent": "ClipGeniusAI/1.0" },
  });
  if (!response.ok || !response.body) {
    throw new Error(`Gagal mengunduh sumber video (HTTP ${response.status}).`);
  }
  // Re-check after redirects to prevent DNS-rebinding / open-redirect SSRF.
  await assertPublicHttpUrl(response.url);
  const contentType = response.headers.get("content-type") || "";
  const declaredLength = Number(response.headers.get("content-length") || 0);
  if (declaredLength && declaredLength > maxBytes) {
    throw new Error("Ukuran sumber video melebihi batas.");
  }
  await fsp.mkdir(path.dirname(destination), { recursive: true });
  let written = 0;
  const limiter = new Transform({
    transform(chunk: Buffer, _enc, callback) {
      written += chunk.length;
      if (written > maxBytes) {
        callback(new Error("file_too_large"));
        return;
      }
      callback(null, chunk);
    },
  });
  await pipeline(Readable.fromWeb(response.body as never), limiter, fs.createWriteStream(destination));
  return { bytes: written, contentType };
}

export async function hasFfmpeg(): Promise<boolean> {
  try {
    const result = await runProcess(getFfmpegPath(), ["-version"], { timeoutMs: 10000 });
    return result.code === 0;
  } catch {
    return false;
  }
}
