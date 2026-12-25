import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Captions,
  CheckCircle2,
  FileVideo,
  Gauge,
  Languages,
  Palette,
  Play,
  Scissors,
  Sparkles,
  TrendingUp,
  Users,
  Wand2,
} from "lucide-react";
import { requireAuth } from "@/lib/auth/guards";
import {
  getProject,
  getSourceVideo,
  getTranscript,
  listMoments,
  listProjectClips,
  listProjectJobs,
  projectStats,
} from "@/lib/repos/projects";
import { getServerI18n } from "@/lib/i18n/server";
import { aiMode } from "@/lib/ai";
import { formatBytes, formatDate, formatDuration, formatTimecode, timeAgo } from "@/lib/utils";
import { storageUrl } from "@/lib/storage";
import { jsonParse } from "@/lib/db";
import { PageHeader } from "@/components/dashboard/ui";
import { ProjectStatusBadge, ClipStatusBadge } from "@/components/dashboard/status-badge";
import { AnalyzeButton } from "@/components/projects/analyze-button";
import { MomentList, type MomentItem } from "@/components/projects/moment-list";
import { ActiveJobs } from "@/components/jobs/active-jobs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScoreRing } from "@/components/ui/score-ring";
import type { ScoreBreakdown } from "@/lib/types";

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  const { id } = await params;
  const { locale, dict } = await getServerI18n();
  const project = getProject(auth.user.id, id);
  if (!project) notFound();

  const source = getSourceVideo(id);
  const bundle = getTranscript(id);
  const moments = listMoments(id);
  const clips = listProjectClips(id);
  const jobs = listProjectJobs(id);
  const stats = projectStats(id);
  const mode = aiMode();
  const duration = source?.duration_seconds ?? 0;
  const averageScore = moments.length
    ? Math.round(moments.reduce((total, moment) => total + moment.virality_score, 0) / moments.length)
    : 0;
  const activeAnalysis = jobs.find(
    (job) => job.type === "analyze" && (job.status === "queued" || job.status === "running"),
  );
  const failedAnalysis = jobs.find((job) => job.type === "analyze" && job.status === "failed");
  const sourceError = source?.error || failedAnalysis?.error || null;
  const clipByMoment = new Map(
    clips.filter((clip) => clip.moment_id).map((clip) => [clip.moment_id as string, clip]),
  );

  const momentItems: MomentItem[] = moments.map((moment) => {
    const clip = clipByMoment.get(moment.id);
    return {
      id: moment.id,
      title: moment.title,
      start: moment.start_seconds,
      end: moment.end_seconds,
      duration: moment.duration_seconds,
      transcript: moment.transcript_text,
      category: moment.category,
      hook: moment.hook,
      score: moment.virality_score,
      breakdown: jsonParse<ScoreBreakdown>(moment.score_breakdown, {
        hook: 60,
        retention: 60,
        storytelling: 60,
        emotion: 60,
        information: 60,
        relevance: 60,
      }),
      reason: moment.ai_reason,
      clipId: clip?.id,
      clipStatus: clip?.status,
    };
  });

  const sourceVideoUrl = storageUrl(source?.storage_path);
  const posterUrl = storageUrl(project.thumbnail_path);
  const platforms = jsonParse<string[]>(project.target_platforms, []);

  return (
    <div>
      <div className="mb-4">
        <Link
          href="/dashboard/projects"
          className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          {dict.projects.title}
        </Link>
      </div>

      <PageHeader
        title={project.title}
        description={`${formatDate(project.created_at, locale === "id" ? "id-ID" : "en-US")} · ${formatDuration(duration)} · ${project.aspect_ratio}`}
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <ProjectStatusBadge status={project.status} />
            <Badge variant="outline" className="capitalize">{project.language.toUpperCase()} → {project.subtitle_language.toUpperCase()}</Badge>
            {mode.demo ? <Badge variant="warning">{dict.dashboard.demoMode}</Badge> : <Badge variant="success">{dict.dashboard.aiMode}</Badge>}
          </div>
        }
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href={`/dashboard/clips?projectId=${project.id}`}>
                <Scissors className="size-4" />
                {dict.clips.title}
              </Link>
            </Button>
            {source ? (
              <AnalyzeButton
                projectId={project.id}
                duration={duration}
                active={Boolean(activeAnalysis)}
                label={moments.length > 0 ? dict.projects.reanalyze : dict.projects.runAnalysis}
              />
            ) : (
              <Button asChild variant="gradient" size="sm">
                <Link href="/dashboard/new">
                  <Wand2 className="size-4" />
                  {dict.nav.newVideo}
                </Link>
              </Button>
            )}
          </>
        }
      />

      {!source ? (
        <div className="mb-5 rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] p-4 text-[12.5px] text-amber-700 dark:text-amber-300">
          {dict.projects.noSource}{" "}
          <Link href="/dashboard/new" className="font-semibold underline">
            {dict.nav.newVideo}
          </Link>
        </div>
      ) : null}

      {project.status === "failed" && sourceError ? (
        <div className="mb-5 rounded-2xl border border-destructive/25 bg-destructive/[0.04] p-4">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
              <AlertTriangle className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-destructive">
                {locale === "id" ? "Analisis gagal" : "Analysis failed"}
              </p>
              <p className="mt-1 break-words text-[11.5px] leading-relaxed text-muted-foreground">
                {sourceError}
              </p>
              {source?.kind === "url" ? (
                <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
                  {locale === "id"
                    ? "Untuk tautan YouTube/TikTok/Instagram, pastikan yt-dlp terpasang di server (folder bin/ atau YTDLP_PATH). Setelah itu klik “Jalankan analisis AI” untuk mencoba lagi. Alternatif: buat proyek baru dan unggah file videonya langsung."
                    : "For YouTube/TikTok/Instagram links, make sure yt-dlp is installed on the server (bin/ folder or YTDLP_PATH). Then click “Run AI analysis” to retry. Alternatively, create a new project and upload the video file directly."}
                </p>
              ) : null}
              <div className="mt-2.5 flex flex-wrap gap-2">
                <AnalyzeButton
                  projectId={project.id}
                  duration={duration}
                  label={locale === "id" ? "Coba lagi" : "Retry"}
                  variant="outline"
                  size="sm"
                />
                <Button asChild variant="outline" size="sm" className="h-8">
                  <Link href="/dashboard/new">
                    <Wand2 className="size-3.5" />
                    {locale === "id" ? "Buat proyek baru / unggah file" : "New project / upload file"}
                  </Link>
                </Button>
                <Button asChild variant="ghost" size="sm" className="h-8">
                  <Link href="/dashboard/settings">
                    {locale === "id" ? "Cek status layanan" : "Check service status"}
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <div className="space-y-5">
          <section className="rounded-2xl border border-border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold">
                  {dict.projects.foundMoments} ({moments.length})
                </h2>
                <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                  {locale === "id"
                    ? "Setiap momen diberi skor potensi viral dan alasan yang bisa dibaca."
                    : "Every moment gets a virality score and a readable reason."}
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
                <CheckCircle2 className="size-3.5 text-emerald-500" />
                {stats.clips} {dict.projects.clips} · {stats.readyClips} {dict.common.ready.toLowerCase()}
              </div>
            </div>
            <div className="p-4 sm:p-5">
              {activeAnalysis ? (
                <div className="mb-4">
                  <ActiveJobs initialJobs={[activeAnalysis]} projectId={project.id} showEmpty={false} />
                </div>
              ) : null}
              <MomentList projectId={project.id} moments={momentItems} />
            </div>
          </section>

          {clips.length > 0 ? (
            <section className="rounded-2xl border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border px-5 py-4">
                <h2 className="text-[15px] font-semibold">{dict.clips.title}</h2>
                <Button asChild variant="ghost" size="sm" className="h-8 text-[11.5px]">
                  <Link href={`/dashboard/clips?projectId=${project.id}`}>{dict.common.viewAll}</Link>
                </Button>
              </div>
              <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
                {clips.map((clip) => {
                  const thumb = storageUrl(clip.thumbnail_path);
                  return (
                    <Link
                      key={clip.id}
                      href={`/dashboard/editor/${clip.id}`}
                      className="group overflow-hidden rounded-xl border border-border bg-surface-1/50 transition hover:border-primary/30"
                    >
                      <div className="relative aspect-video overflow-hidden bg-[linear-gradient(135deg,#2e1065,#4c1d95,#1e3a8a)]">
                        {thumb ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={thumb} alt="" className="size-full object-cover" loading="lazy" />
                        ) : (
                          <div className="flex size-full items-center justify-center">
                            <Play className="size-6 text-white/50" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                        <div className="absolute right-2 top-2">
                          <ScoreRing score={clip.virality_score} size={34} strokeWidth={3} className="[&_span]:text-white" />
                        </div>
                        <span className="absolute bottom-2 left-2 rounded bg-black/55 px-1.5 py-0.5 text-[9px] font-semibold text-white backdrop-blur">
                          {formatDuration(clip.duration_seconds)} · {clip.aspect_ratio}
                        </span>
                      </div>
                      <div className="p-3">
                        <p className="truncate text-[12.5px] font-semibold">{clip.title}</p>
                        <div className="mt-1.5 flex items-center justify-between">
                          <span className="text-[10px] text-muted-foreground">{timeAgo(clip.created_at, locale)}</span>
                          <ClipStatusBadge status={clip.status} />
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          ) : null}

          {bundle ? (
            <details className="group rounded-2xl border border-border bg-card">
              <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4">
                <span className="text-[14.5px] font-semibold">{dict.projects.transcript}</span>
                <span className="flex items-center gap-2 text-[10.5px] text-muted-foreground">
                  <Badge variant="outline">{bundle.segments.length} segmen</Badge>
                  <Badge variant="outline" className="uppercase">{bundle.transcript.language}</Badge>
                  <Badge variant={bundle.transcript.provider === "demo" ? "warning" : "success"}>
                    {bundle.transcript.provider === "demo" ? "Demo" : "Whisper"}
                  </Badge>
                </span>
              </summary>
              <div className="border-t border-border p-4">
                <div className="flex flex-wrap gap-1.5 pb-3">
                  {bundle.speakers.map((speaker) => (
                    <span
                      key={speaker.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-[10.5px]"
                    >
                      <span className="size-2 rounded-full" style={{ backgroundColor: speaker.color }} />
                      {speaker.label} · {formatDuration(speaker.talk_seconds)}
                    </span>
                  ))}
                </div>
                <div className="thin-scrollbar max-h-[380px] space-y-2 overflow-y-auto pr-1">
                  {bundle.segments.map((segment) => (
                    <div key={segment.id} className="flex gap-2.5 rounded-lg px-2 py-1.5 hover:bg-muted/50">
                      <span className="w-11 shrink-0 pt-0.5 font-mono text-[9.5px] text-muted-foreground">
                        {formatTimecode(segment.start).slice(3, 8)}
                      </span>
                      <div>
                        {segment.speaker ? (
                          <span className="mb-0.5 block text-[9.5px] font-semibold uppercase tracking-wide text-primary/80">
                            {segment.speaker}
                          </span>
                        ) : null}
                        <p className="text-[12px] leading-relaxed text-foreground/85">{segment.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </details>
          ) : null}
        </div>

        <div className="space-y-5 xl:sticky xl:top-24 xl:self-start">
          <section className="overflow-hidden rounded-2xl border border-border bg-card">
            {sourceVideoUrl ? (
              <video
                src={sourceVideoUrl}
                poster={posterUrl ?? undefined}
                controls
                preload="metadata"
                className="aspect-video w-full bg-black object-contain"
              />
            ) : (
              <div className="flex aspect-video flex-col items-center justify-center gap-2 bg-surface-1 text-muted-foreground">
                <FileVideo className="size-8" />
                <span className="text-[11.5px]">{dict.projects.noSource}</span>
              </div>
            )}
            <div className="space-y-2 p-4 text-[11.5px]">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">{dict.projects.source}</span>
                <span className="max-w-[60%] truncate font-medium">{source?.original_name ?? "—"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">{dict.projects.duration}</span>
                <span className="font-medium">{formatDuration(duration)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">{dict.newProject.resolution}</span>
                <span className="font-medium">
                  {source?.width && source?.height ? `${source.width}×${source.height}` : "—"}
                  {source?.fps ? ` · ${Math.round(source.fps)} fps` : ""}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">{dict.newProject.fileSize}</span>
                <span className="font-medium">{source ? formatBytes(source.size_bytes) : "—"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">{dict.newProject.platforms}</span>
                <span className="font-medium uppercase">{platforms.join(" · ") || "—"}</span>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="flex items-center gap-1.5 text-[13px] font-semibold">
              <Gauge className="size-4 text-primary" />
              {dict.projects.analysis}
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {[
                { label: dict.projects.foundMoments, value: moments.length, icon: Sparkles },
                { label: dict.projects.clips, value: clips.length, icon: Scissors },
                { label: locale === "id" ? "Segmen transkrip" : "Transcript segments", value: bundle?.segments.length ?? 0, icon: Languages },
                { label: locale === "id" ? "Rata-rata skor" : "Average score", value: averageScore || "—", icon: TrendingUp },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="rounded-xl bg-surface-1/70 p-2.5">
                    <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                      <Icon className="size-3" />
                      {item.label}
                    </div>
                    <p className="mt-1 text-lg font-extrabold tabular-nums">{item.value}</p>
                  </div>
                );
              })}
            </div>

            {activeAnalysis ? (
              <div className="mt-3 rounded-xl bg-primary/5 p-2.5 text-[11px] text-primary">
                {locale === "id" ? "Analisis sedang berjalan — progres tampil di panel momen." : "Analysis in progress — see the moments panel."}
              </div>
            ) : (
              <div className="mt-3 flex flex-col gap-2">
                <AnalyzeButton
                  projectId={project.id}
                  duration={duration}
                  variant={moments.length ? "outline" : "gradient"}
                  label={moments.length ? dict.projects.reanalyze : dict.projects.runAnalysis}
                />
                {moments.length > 0 ? (
                  <p className="text-center text-[10px] text-muted-foreground">
                    {locale === "id"
                      ? "Analisis ulang akan mengganti rekomendasi momen yang ada."
                      : "Re-analysis replaces the current moment suggestions."}
                  </p>
                ) : null}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-dashed border-border bg-surface-1/50 p-4">
            <p className="flex items-center gap-1.5 text-[11.5px] font-semibold">
              <Users className="size-3.5 text-primary" />
              {dict.projects.speakers}
            </p>
            {bundle && bundle.speakers.length > 0 ? (
              <div className="mt-2 space-y-1.5">
                {bundle.speakers.map((speaker) => (
                  <div key={speaker.id} className="flex items-center gap-2 text-[11px]">
                    <span className="size-2 rounded-full" style={{ backgroundColor: speaker.color }} />
                    <span className="flex-1">{speaker.label}</span>
                    <span className="text-muted-foreground">{formatDuration(speaker.talk_seconds)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-[10.5px] text-muted-foreground">{dict.common.empty}</p>
            )}
            <div className="mt-3 flex items-start gap-1.5 text-[10px] leading-relaxed text-muted-foreground">
              <Languages className="mt-0.5 size-3 shrink-0" />
              {locale === "id"
                ? "Pembicara dideteksi dari pola jeda. Deteksi diarisasi penuh memerlukan model khusus."
                : "Speakers are detected from pause patterns. Full diarisation needs a dedicated model."}
            </div>
          </section>

          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm" className="flex-1">
              <Link href="/dashboard/brand">
                <Palette className="size-3.5" /> {dict.nav.brand}
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm" className="flex-1">
              <Link href={`/dashboard/social?projectId=${project.id}`}>
                <Captions className="size-3.5" /> {dict.nav.social}
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
