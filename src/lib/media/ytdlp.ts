import fs from "node:fs";
import path from "node:path";
import { getFfmpegPath, runProcess } from "@/lib/media/ffmpeg";

let availabilityCache: { value: boolean; at: number } | null = null;

/** Resolves yt-dlp from YTDLP_PATH, ./bin, ./tools, or the system PATH. */
export function resolveYtDlpPath(): string {
  const exe = process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp";
  const envPath = process.env.YTDLP_PATH;
  if (envPath) return envPath;
  const candidates = [
    path.join(process.cwd(), "bin", exe),
    path.join(process.cwd(), "tools", exe),
    path.join(process.cwd(), exe),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return "yt-dlp";
}

export async function isYtDlpAvailable(): Promise<boolean> {
  if (availabilityCache && Date.now() - availabilityCache.at < 60_000) {
    return availabilityCache.value;
  }
  try {
    const result = await runProcess(resolveYtDlpPath(), ["--version"], { timeoutMs: 10_000 });
    availabilityCache = { value: result.code === 0, at: Date.now() };
    return result.code === 0;
  } catch {
    availabilityCache = { value: false, at: Date.now() };
    return false;
  }
}

export function isPlatformUrl(rawUrl: string): boolean {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return [
      "youtube.com",
      "www.youtube.com",
      "m.youtube.com",
      "youtu.be",
      "tiktok.com",
      "www.tiktok.com",
      "instagram.com",
      "www.instagram.com",
      "facebook.com",
      "www.facebook.com",
      "fb.watch",
      "vimeo.com",
      "www.vimeo.com",
      "twitter.com",
      "x.com",
    ].some((domain) => host === domain || host.endsWith(`.${domain}`));
  } catch {
    return false;
  }
}

export async function downloadWithYtDlp(
  url: string,
  destination: string,
  onProgress?: (percent: number) => void,
): Promise<void> {
  await fs.promises.mkdir(path.dirname(destination), { recursive: true });
  const ffmpegDir = path.dirname(getFfmpegPath());
  const proxy = process.env.YTDLP_PROXY || process.env.HTTPS_PROXY || process.env.HTTP_PROXY;
  const result = await runProcess(
    resolveYtDlpPath(),
    [
      "--no-playlist",
      "--no-warnings",
      "--restrict-filenames",
      "--newline",
      "--no-colors",
      "--force-ipv4",
      ...(proxy ? ["--proxy", proxy] : []),
      "--concurrent-fragments",
      "4",
      "--retries",
      "30",
      "--fragment-retries",
      "30",
      "--continue",
      "--ffmpeg-location",
      ffmpegDir,
      "-f",
      "bv*[height<=1080][protocol=https][ext=mp4]+ba[ext=m4a]/bv*[height<=1080][protocol=https]+ba/b[protocol=https]/b",
      "--merge-output-format",
      "mp4",
      "--remux-video",
      "mp4",
      "-o",
      destination,
      url,
    ],
    {
      timeoutMs: 45 * 60 * 1000,
      onStderr: (chunk) => {
        if (!onProgress) return;
        const matches = [...chunk.matchAll(/\[download\]\s+(\d+(?:\.\d+)?)%/g)];
        const last = matches[matches.length - 1];
        if (last) onProgress(Number(last[1]));
      },
    },
  );
  if (result.code !== 0 || !fs.existsSync(destination)) {
    const raw = result.stderr;
    const isNetworkError = /getaddrinfo|Failed to resolve|Temporary failure in name resolution|Read timed out|Connection reset/i.test(raw);
    if (isNetworkError) {
      throw new Error(
        "Unduhan video terputus karena koneksi/DNS ke server CDN platform gagal. Periksa jaringan atau DNS server, coba lagi (unduhan akan dilanjutkan dari bagian yang sudah ada), gunakan koneksi/VPN yang stabil, atau unggah file video langsung.",
      );
    }
    const detail = raw
      .split(/\r?\n/)
      .filter((line) => line.trim() && !line.startsWith("[debug]"))
      .slice(-4)
      .join(" ");
    throw new Error(
      detail
        ? `Gagal mengunduh video dari tautan: ${detail.slice(0, 500)}`
        : "Gagal mengunduh video dari tautan. Pastikan Anda memiliki hak atas konten dan tautan dapat diakses publik.",
    );
  }
}
