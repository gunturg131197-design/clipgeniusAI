import Link from "next/link";
import { Clapperboard, PlusCircle, Scissors, Search } from "lucide-react";
import { requireAuth } from "@/lib/auth/guards";
import { countClips, listClips } from "@/lib/repos/clips";
import { listProjects } from "@/lib/repos/projects";
import { getServerI18n } from "@/lib/i18n/server";
import { formatDuration, timeAgo } from "@/lib/utils";
import { storageUrl } from "@/lib/storage";
import { PageHeader } from "@/components/dashboard/ui";
import { ClipStatusBadge } from "@/components/dashboard/status-badge";
import { ClipActions } from "@/components/clips/clip-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ScoreRing } from "@/components/ui/score-ring";
import { cn } from "@/lib/utils";

export default async function ClipsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; projectId?: string; q?: string }>;
}) {
  const auth = await requireAuth();
  const { status = "all", projectId, q = "" } = await searchParams;
  const { locale, dict } = await getServerI18n();
  const clips = listClips(auth.user.id, {
    status,
    projectId,
    search: q || undefined,
    limit: 60,
  });
  const projects = listProjects(auth.user.id, { limit: 100 });
  const projectMap = new Map(projects.map((project) => [project.id, project.title]));
  const total = countClips(auth.user.id);
  const activeProject = projectId ? projects.find((project) => project.id === projectId) : null;

  const tabs = [
    { value: "all", label: dict.common.all },
    { value: "ready", label: dict.common.ready },
    { value: "draft", label: dict.clips.draftBadge },
    { value: "rendering", label: dict.clips.rendering },
    { value: "failed", label: dict.common.failed },
  ];

  function hrefFor(nextStatus: string) {
    const params = new URLSearchParams();
    if (nextStatus !== "all") params.set("status", nextStatus);
    if (projectId) params.set("projectId", projectId);
    if (q) params.set("q", q);
    return `/dashboard/clips${params.toString() ? `?${params.toString()}` : ""}`;
  }

  return (
    <div>
      <PageHeader
        title={dict.clips.title}
        description={
          activeProject
            ? `${dict.clips.project}: ${activeProject.title}`
            : `${dict.clips.subtitle} · ${total} ${dict.projects.clips}`
        }
        actions={
          <Button asChild variant="gradient" size="sm">
            <Link href="/dashboard/new">
              <PlusCircle className="size-4" /> {dict.nav.newVideo}
            </Link>
          </Button>
        }
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((tab) => (
            <Link
              key={tab.value}
              href={hrefFor(tab.value)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-[12px] font-medium transition",
                status === tab.value
                  ? "border-primary/30 bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </Link>
          ))}
          {activeProject ? (
            <Link
              href={`/dashboard/projects/${activeProject.id}`}
              className="rounded-full border border-border bg-card px-3 py-1.5 text-[12px] font-medium text-muted-foreground hover:text-foreground"
            >
              {dict.dashboard.viewProject}
            </Link>
          ) : null}
        </div>
        <form action="/dashboard/clips" method="get" className="relative w-full sm:w-60">
          {status !== "all" ? <input type="hidden" name="status" value={status} /> : null}
          {projectId ? <input type="hidden" name="projectId" value={projectId} /> : null}
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/60" />
          <Input name="q" defaultValue={q} placeholder={dict.common.search} className="h-9 pl-9 text-[12.5px]" />
        </form>
      </div>

      {clips.length === 0 ? (
        <EmptyState
          icon={<Scissors />}
          title={dict.clips.empty}
          description={dict.clips.emptyDesc}
          action={
            <Button asChild variant="gradient" size="sm">
              <Link href="/dashboard/projects">
                <Clapperboard className="size-4" /> {dict.projects.title}
              </Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {clips.map((clip) => {
            const thumb = storageUrl(clip.thumbnail_path);
            return (
              <div
                key={clip.id}
                className="group overflow-hidden rounded-2xl border border-border bg-card transition hover:border-primary/30 hover:shadow-soft"
              >
                <div className="relative aspect-[9/13] overflow-hidden bg-[linear-gradient(135deg,#2e1065,#4c1d95,#1e3a8a)]">
                  <Link href={`/dashboard/editor/${clip.id}`}>
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={thumb}
                        alt={clip.title}
                        className="size-full object-cover transition duration-500 group-hover:scale-[1.03]"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center">
                        <Clapperboard className="size-8 text-white/40" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/5 to-transparent" />
                    <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                      <span className="rounded bg-black/50 px-1.5 py-0.5 text-[9px] font-semibold text-white backdrop-blur">
                        {clip.aspect_ratio}
                      </span>
                      <span className="rounded bg-black/50 px-1.5 py-0.5 text-[9px] font-semibold text-white backdrop-blur">
                        {formatDuration(clip.duration_seconds)}
                      </span>
                    </div>
                    <div className="absolute bottom-2.5 left-2.5 right-10">
                      <p className="line-clamp-2 text-[11.5px] font-semibold leading-snug text-white">
                        {clip.title}
                      </p>
                      <p className="mt-1 truncate text-[9px] text-white/60">
                        {projectMap.get(clip.project_id) ?? ""} · {timeAgo(clip.created_at, locale)}
                      </p>
                    </div>
                  </Link>
                  <div className="absolute right-2 top-2">
                    <ClipActions clipId={clip.id} ready={Boolean(clip.storage_path)} />
                  </div>
                  <div className="absolute bottom-2 right-2">
                    <ScoreRing score={clip.virality_score} size={32} strokeWidth={3} className="[&_span]:text-white" />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 p-2.5">
                  <ClipStatusBadge status={clip.status} />
                  <Button asChild size="sm" variant="ghost" className="h-7 px-2 text-[11px]">
                    <Link href={`/dashboard/editor/${clip.id}`}>{dict.clips.openEditor}</Link>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
