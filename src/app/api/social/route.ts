import { all } from "@/lib/db";
import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";
import { apiRequireAuth } from "@/lib/auth/guards";
import { socialPostSchema } from "@/lib/validation";
import { createSocialPost, getClip } from "@/lib/repos/clips";
import type { SocialPost } from "@/lib/types";

export const runtime = "nodejs";

export async function GET() {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const posts = all<SocialPost & { clip_title: string; thumbnail_path: string | null; project_id: string }>(
      `SELECT s.*, c.title AS clip_title, c.thumbnail_path, c.project_id
       FROM social_posts s JOIN generated_clips c ON c.id = s.clip_id
       WHERE s.user_id = ? ORDER BY s.created_at DESC LIMIT 100`,
      result.auth.user.id,
    );
    const clips = all<{ id: string; title: string; caption_text: string | null; project_id: string }>(
      `SELECT id, title, caption_text, project_id FROM generated_clips
       WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`,
      result.auth.user.id,
    );
    return jsonOk({ posts, clips });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const body = await readJson(request);
    const input = socialPostSchema.parse(body);
    const clip = getClip(result.auth.user.id, input.clipId);
    if (!clip) return jsonError("Klip tidak ditemukan.", "NOT_FOUND", 404);
    const id = createSocialPost({
      userId: result.auth.user.id,
      clipId: input.clipId,
      platform: input.platform,
      caption: input.caption,
      hashtags: input.hashtags,
      status: input.status,
      scheduledFor: input.scheduledFor,
    });
    return jsonOk({ id }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
