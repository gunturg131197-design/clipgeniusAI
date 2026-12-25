import fs from "node:fs";
import { Readable } from "node:stream";
import { handleRouteError, jsonError } from "@/lib/api";
import { apiRequireAuth } from "@/lib/auth/guards";
import { getClip } from "@/lib/repos/clips";
import { absoluteStoragePath, storageExists } from "@/lib/storage";
import { slugify } from "@/lib/utils";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { id } = await params;
    const clip = getClip(result.auth.user.id, id);
    if (!clip) return jsonError("Klip tidak ditemukan.", "NOT_FOUND", 404);
    if (!clip.storage_path || !storageExists(clip.storage_path)) {
      return jsonError("Video belum dirender. Render klip terlebih dahulu.", "NO_RENDER", 404);
    }
    const absolute = absoluteStoragePath(clip.storage_path);
    const stat = fs.statSync(absolute);
    const stream = fs.createReadStream(absolute);
    return new Response(Readable.toWeb(stream) as ReadableStream, {
      headers: {
        "Content-Type": "video/mp4",
        "Content-Length": String(stat.size),
        "Content-Disposition": `attachment; filename="${slugify(clip.title) || "clipgenius"}.mp4"`,
        "Cache-Control": "private, max-age=0, must-revalidate",
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
