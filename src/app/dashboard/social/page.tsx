import { requireAuth } from "@/lib/auth/guards";
import { listCaptionsForUser, listClips, listSocialPostDetails } from "@/lib/repos/clips";
import { listProjects } from "@/lib/repos/projects";
import { getDefaultBrandTemplate } from "@/lib/repos/brand";
import { aiMode } from "@/lib/ai";
import { getServerI18n } from "@/lib/i18n/server";
import { storageUrl } from "@/lib/storage";
import { PageHeader } from "@/components/dashboard/ui";
import { SocialStudio } from "@/components/social/social-studio";

export default async function SocialPage({
  searchParams,
}: {
  searchParams: Promise<{ clipId?: string; projectId?: string }>;
}) {
  const auth = await requireAuth();
  const { clipId, projectId } = await searchParams;
  const { dict } = await getServerI18n();
  const clips = listClips(auth.user.id, { limit: 60, projectId });
  const projects = listProjects(auth.user.id, { limit: 100 });
  const projectMap = new Map(projects.map((project) => [project.id, project.title]));
  const captions = listCaptionsForUser(auth.user.id);
  const posts = listSocialPostDetails(auth.user.id);
  const template = getDefaultBrandTemplate(auth.user.id);
  const mode = aiMode();

  return (
    <div>
      <PageHeader title={dict.social.title} description={dict.social.subtitle} />
      <SocialStudio
        clips={clips.map((clip) => ({
          id: clip.id,
          title: clip.title,
          projectId: clip.project_id,
          projectTitle: projectMap.get(clip.project_id) ?? "",
          thumbnailUrl: storageUrl(clip.thumbnail_path),
          duration: clip.duration_seconds,
          virality: clip.virality_score,
          captionText: clip.caption_text,
        }))}
        captions={captions.map((caption) => ({
          id: caption.id,
          clipId: caption.clip_id,
          kind: caption.kind,
          content: caption.content,
          provider: caption.provider,
          createdAt: caption.created_at,
        }))}
        posts={posts.map((post) => ({
          id: post.id,
          clipId: post.clip_id,
          clipTitle: post.clip_title,
          thumbnailUrl: storageUrl(post.thumbnail_path),
          platform: post.platform,
          caption: post.caption,
          hashtags: post.hashtags,
          status: post.status,
          createdAt: post.created_at,
        }))}
        defaultBrandVoice={template?.brand_voice_sample ?? ""}
        demo={mode.demo}
        initialClipId={clipId}
      />
    </div>
  );
}
