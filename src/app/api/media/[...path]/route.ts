import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { apiRequireAuth } from "@/lib/auth/guards";
import { absoluteStoragePath } from "@/lib/storage";

export const runtime = "nodejs";

const MIME: Record<string, string> = {
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ass": "text/plain; charset=utf-8",
  ".srt": "application/x-subrip; charset=utf-8",
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const auth = await apiRequireAuth();
  if (!auth.ok) return auth.response;
  const { path: segments } = await params;
  const relative = segments.join("/");
  const owner = segments[1];
  if (owner !== auth.auth.user.id) {
    return new Response("Forbidden", { status: 403 });
  }

  let absolute: string;
  try {
    absolute = absoluteStoragePath(relative);
  } catch {
    return new Response("Invalid path", { status: 400 });
  }
  if (!fs.existsSync(absolute) || fs.statSync(absolute).isDirectory()) {
    return new Response("Not found", { status: 404 });
  }

  const stat = fs.statSync(absolute);
  const ext = path.extname(absolute).toLowerCase();
  const contentType = MIME[ext] || "application/octet-stream";
  const range = request.headers.get("range");

  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    if (match) {
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
      if (start > end || start >= stat.size) {
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${stat.size}` },
        });
      }
      const stream = fs.createReadStream(absolute, { start, end });
      return new Response(Readable.toWeb(stream) as ReadableStream, {
        status: 206,
        headers: {
          "Content-Type": contentType,
          "Content-Length": String(end - start + 1),
          "Content-Range": `bytes ${start}-${end}/${stat.size}`,
          "Accept-Ranges": "bytes",
          "Cache-Control": "private, max-age=3600",
        },
      });
    }
  }

  const stream = fs.createReadStream(absolute);
  return new Response(Readable.toWeb(stream) as ReadableStream, {
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(stat.size),
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
