import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Film } from "lucide-react";
import { requireAuth } from "@/lib/auth/guards";
import { getClipBundle } from "@/lib/repos/clips";
import { getSourceVideo, getTranscript } from "@/lib/repos/projects";
import { storageUrl } from "@/lib/storage";
import { all } from "@/lib/db";
import type { ProcessingJob } from "@/lib/types";
import { ClipEditor, type EditorSegment } from "@/components/editor/clip-editor";
import { Button } from "@/components/ui/button";

export default async function EditorPage({ params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  const { id } = await params;
  const bundle = getClipBundle(auth.user.id, id);
  if (!bundle) notFound();

  const source = getSourceVideo(bundle.project.id);
  const transcript = getTranscript(bundle.project.id);
  const activeJob = all<ProcessingJob>(
    "SELECT * FROM processing_jobs WHERE clip_id = ? AND type = 'render' AND status IN ('queued','running') ORDER BY created_at DESC LIMIT 1",
    id,
  )[0];

  if (!source?.storage_path) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <Film className="mx-auto size-8 text-muted-foreground" />
        <h1 className="mt-3 text-lg font-semibold">Video sumber tidak tersedia</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Unggah ulang video atau jalankan analisis terlebih dahulu.
        </p>
        <Button asChild variant="outline" className="mt-4">
          <Link href={`/dashboard/projects/${bundle.project.id}`}>
            <ArrowLeft className="size-4" /> Kembali ke proyek
          </Link>
        </Button>
      </div>
    );
  }

  const segments: EditorSegment[] = (transcript?.segments ?? [])
    .filter(
      (segment) =>
        segment.end > bundle.clip.start_seconds - 2 && segment.start < bundle.clip.end_seconds + 2,
    )
    .map((segment) => ({
      id: segment.id,
      start: segment.start,
      end: segment.end,
      text: segment.text,
      speaker: segment.speaker,
    }));

  return (
    <ClipEditor
      clip={{
        id: bundle.clip.id,
        title: bundle.clip.title,
        start: bundle.clip.start_seconds,
        end: bundle.clip.end_seconds,
        aspect: bundle.clip.aspect_ratio,
        status: bundle.clip.status,
        renderedUrl: storageUrl(bundle.clip.storage_path),
        thumbnailUrl: storageUrl(bundle.clip.thumbnail_path),
        captionText: bundle.clip.caption_text,
        viralityScore: bundle.clip.virality_score,
      }}
      source={{
        url: storageUrl(source.storage_path),
        duration: source.duration_seconds || Math.max(bundle.clip.end_seconds, 60),
        width: source.width,
        height: source.height,
        hasAudio: Boolean(source.has_audio),
        originalName: source.original_name,
      }}
      segments={segments}
      subtitleSettings={bundle.subtitleSettings}
      projectId={bundle.project.id}
      projectTitle={bundle.project.title}
      initialJob={
        activeJob
          ? {
              id: activeJob.id,
              status: activeJob.status,
              stage: activeJob.stage,
              progress: activeJob.progress,
              error: activeJob.error,
            }
          : null
      }
    />
  );
}
