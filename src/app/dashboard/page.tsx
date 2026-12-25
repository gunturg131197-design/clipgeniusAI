import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Clapperboard,
  Cpu,
  Film,
  FolderKanban,
  HardDrive,
  PlusCircle,
  Scissors,
  Sparkles,
  TrendingUp,
  Wand2,
} from "lucide-react";
import { requireAuth } from "@/lib/auth/guards";
import { getDashboardStats } from "@/lib/repos/stats";
import { listActivity } from "@/lib/activity";
import { getSystemInfo, getStorageInfo } from "@/lib/system";
import { aiMode } from "@/lib/ai";
import { getServerI18n } from "@/lib/i18n/server";
import { formatBytes, formatDate, formatDuration, timeAgo } from "@/lib/utils";
import { storageUrl } from "@/lib/storage";
import { PageHeader, SectionCard, StatCard } from "@/components/dashboard/ui";
import { ProjectStatusBadge, ClipStatusBadge } from "@/components/dashboard/status-badge";
import { ActiveJobs } from "@/components/jobs/active-jobs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
import { ScoreRing } from "@/components/ui/score-ring";

export default async function DashboardPage() {
  const auth = await requireAuth();
  const { locale, dict } = await getServerI18n();
  const mode = aiMode();
  const stats = getDashboardStats(auth.user.id);
  const storage = await getStorageInfo();
  const system = await getSystemInfo();
  const activity = listActivity(auth.user.id, 8);
  const name = auth.profile.full_name?.split(" ")[0] || auth.user.email.split("@")[0];

  const maxActivity = Math.max(1, ...stats.activitySeries.map((day) => Math.max(day.projects, day.clips)));
  const totalRecent = stats.activitySeries.reduce(
    (acc, day) => ({ projects: acc.projects + day.projects, clips: acc.clips + day.clips }),
    { projects: 0, clips: 0 },
  );
  const usedPercent = storage.diskTotalBytes
    ? Math.min(100, (storage.usedBytes / storage.diskTotalBytes) * 100)
    : 0;

  return (
    <div>
      <PageHeader
        title={`${dict.dashboard.greeting}, ${name} 👋`}
        description={dict.dashboard.overview}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/projects">
                <FolderKanban className="size-4" />
                {dict.projects.title}
              </Link>
            </Button>
            <Button asChild variant="gradient" size="sm">
              <Link href="/dashboard/new">
                <PlusCircle className="size-4" />
                {dict.dashboard.newProject}
              </Link>
            </Button>
          </>
        }
      />

      {mode.demo ? (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] p-4 sm:flex-row sm:items-center">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400">
            <Sparkles className="size-4" />
          </span>
          <div className="flex-1">
            <p className="text-[13px] font-semibold text-amber-700 dark:text-amber-300">
              {dict.dashboard.demoMode}
            </p>
            <p className="mt-0.5 text-[12px] leading-relaxed text-amber-700/80 dark:text-amber-200/70">
              {mode.description}
            </p>
          </div>
          <Button asChild variant="outline" size="sm" className="shrink-0 border-amber-500/30">
            <Link href="/dashboard/settings">
              {dict.nav.settings} <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={dict.dashboard.totalProjects}
          value={stats.totalProjects}
          hint={`${stats.minutesProcessed} ${dict.dashboard.minutesProcessed}`}
          icon={<FolderKanban />}
          tone="violet"
        />
        <StatCard
          label={dict.dashboard.totalVideos}
          value={stats.totalVideos}
          hint={`${stats.activitySeries.reduce((n, d) => n + d.projects, 0)} ${locale === "id" ? "baru dalam 14 hari" : "new in 14 days"}`}
          icon={<Film />}
          tone="blue"
        />
        <StatCard
          label={dict.dashboard.totalClips}
          value={stats.totalClips}
          hint={`${stats.readyClips} ${dict.common.ready.toLowerCase()}`}
          icon={<Scissors />}
          tone="emerald"
        />
        <StatCard
          label={dict.dashboard.avgScore}
          value={stats.avgVirality ? `${stats.avgVirality}` : "—"}
          hint={stats.avgVirality ? "/ 100" : dict.common.empty}
          icon={<TrendingUp />}
          tone="amber"
        />
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <SectionCard
          title={dict.dashboard.activity}
          description={`${totalRecent.projects} ${locale === "id" ? "proyek" : "projects"} · ${totalRecent.clips} ${dict.projects.clips}`}
          action={
            <div className="hidden items-center gap-3 text-[10.5px] text-muted-foreground sm:flex">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-sm bg-primary" /> {locale === "id" ? "Proyek" : "Projects"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-sm bg-blue-500" /> {dict.projects.clips}
              </span>
            </div>
          }
        >
          <div className="flex h-40 items-end gap-1.5 sm:gap-2">
            {stats.activitySeries.map((day, index) => {
              const projectHeight = (day.projects / maxActivity) * 100;
              const clipHeight = (day.clips / maxActivity) * 100;
              return (
                <div key={day.date} className="group flex h-full flex-1 flex-col justify-end gap-1">
                  <div className="flex h-full items-end justify-center gap-0.5">
                    <div
                      className="w-1/2 max-w-2.5 rounded-t bg-primary/85 transition-all group-hover:bg-primary"
                      style={{ height: `${Math.max(projectHeight, day.projects ? 6 : 0)}%` }}
                      title={`${day.projects} ${locale === "id" ? "proyek" : "projects"}`}
                    />
                    <div
                      className="w-1/2 max-w-2.5 rounded-t bg-blue-500/70 transition-all group-hover:bg-blue-500"
                      style={{ height: `${Math.max(clipHeight, day.clips ? 6 : 0)}%` }}
                      title={`${day.clips} ${dict.projects.clips}`}
                    />
                  </div>
                  {index % 2 === 0 ? (
                    <span className="text-center text-[8.5px] text-muted-foreground">
                      {new Date(day.date).getDate()}
                    </span>
                  ) : (
                    <span className="text-center text-[8.5px] text-transparent">·</span>
                  )}
                </div>
              );
            })}
          </div>
        </SectionCard>

        <SectionCard
          title={dict.dashboard.activeJobs}
          description={dict.jobs.realtime}
          action={<Badge variant={stats.activeJobs.length ? "blue" : "outline"}>{stats.activeJobs.length}</Badge>}
        >
          <ActiveJobs initialJobs={stats.activeJobs} showEmpty />
        </SectionCard>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <SectionCard
          title={dict.dashboard.recentProjects}
          action={
            <Button asChild variant="ghost" size="sm" className="h-8 text-[11.5px]">
              <Link href="/dashboard/projects">
                {dict.common.viewAll} <ArrowUpRight className="size-3.5" />
              </Link>
            </Button>
          }
          contentClassName="p-2"
        >
          {stats.recentProjects.length === 0 ? (
            <EmptyState
              icon={<Film />}
              title={dict.projects.empty}
              description={dict.dashboard.noProjects}
              action={
                <Button asChild size="sm" variant="gradient">
                  <Link href="/dashboard/new">
                    <PlusCircle className="size-4" /> {dict.dashboard.newProject}
                  </Link>
                </Button>
              }
              className="border-0 bg-transparent py-8"
            />
          ) : (
            <div className="divide-y divide-border/70">
              {stats.recentProjects.map((project) => {
                const thumb = storageUrl(project.thumbnail_path);
                return (
                  <Link
                    key={project.id}
                    href={`/dashboard/projects/${project.id}`}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-muted/60"
                  >
                    <div className="relative flex h-11 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[linear-gradient(135deg,#3b0764,#4c1d95,#1e3a8a)]">
                      {thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={thumb} alt="" className="size-full object-cover" loading="lazy" />
                      ) : (
                        <Clapperboard className="size-4 text-white/60" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold">{project.title}</p>
                      <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                        {project.moment_count} {dict.projects.moments} · {project.clip_count} {dict.projects.clips} ·{" "}
                        {timeAgo(project.created_at, locale)}
                      </p>
                    </div>
                    <ProjectStatusBadge status={project.status} />
                  </Link>
                );
              })}
            </div>
          )}
        </SectionCard>

        <div className="space-y-5">
          <SectionCard
            title={dict.dashboard.serviceStatus}
            action={
              <Badge variant={mode.demo ? "warning" : "success"}>
                {mode.demo ? dict.dashboard.demoMode : dict.dashboard.aiActive}
              </Badge>
            }
          >
            <div className="space-y-2.5">
              {[
                {
                  label: dict.dashboard.aiProvider,
                  value: mode.demo ? "Demo (OpenAI belum diatur)" : system.chatModel,
                  ok: !mode.demo,
                  icon: Sparkles,
                },
                {
                  label: "FFmpeg",
                  value: system.ffmpegAvailable ? "Aktif" : "Tidak tersedia",
                  ok: system.ffmpegAvailable,
                  icon: Cpu,
                },
                {
                  label: dict.dashboard.queue,
                  value: `${system.queuedJobs} ${dict.jobs.queued.toLowerCase()} · ${system.queueDriver}`,
                  ok: true,
                  icon: Activity,
                },
              ].map((row) => {
                const Icon = row.icon;
                return (
                  <div key={row.label} className="flex items-center gap-2.5 rounded-lg bg-surface-1/70 px-2.5 py-2">
                    <span className="flex size-7 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                      <Icon className="size-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[9.5px] uppercase tracking-wider text-muted-foreground">{row.label}</p>
                      <p className="truncate text-[11.5px] font-medium">{row.value}</p>
                    </div>
                    <span className={row.ok ? "size-2 rounded-full bg-emerald-500" : "size-2 rounded-full bg-amber-500"} />
                  </div>
                );
              })}
            </div>
          </SectionCard>

          <SectionCard
            title={dict.dashboard.storage}
            action={<HardDrive className="size-4 text-muted-foreground" />}
          >
            <div className="flex items-end justify-between">
              <div>
                <p className="text-2xl font-extrabold tabular-nums">{formatBytes(storage.usedBytes)}</p>
                <p className="text-[10.5px] text-muted-foreground">
                  {locale === "id" ? "Media tersimpan" : "Stored media"}
                </p>
              </div>
              <p className="text-right text-[10.5px] text-muted-foreground">
                {storage.diskTotalBytes ? formatBytes(storage.diskTotalBytes) : "—"}
                <br />
                {dict.dashboard.storageTotal}
              </p>
            </div>
            <Progress value={usedPercent} className="mt-3" />
            <div className="mt-2 flex items-center justify-between text-[10.5px] text-muted-foreground">
              <span>{usedPercent.toFixed(1)}%</span>
              <span>
                {dict.dashboard.storageFree}: {formatBytes(storage.diskFreeBytes)}
              </span>
            </div>
          </SectionCard>

          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-1">
            <Link
              href="/dashboard/new"
              className="group flex items-center gap-3 rounded-xl border border-border bg-card p-3.5 transition hover:border-primary/30"
            >
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Wand2 className="size-4" />
              </span>
              <div className="flex-1">
                <p className="text-[12.5px] font-semibold">{dict.dashboard.quickStart}</p>
                <p className="text-[10.5px] text-muted-foreground">{dict.dashboard.quickStartDesc}</p>
              </div>
              <ArrowRight className="size-4 text-muted-foreground transition group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="/dashboard/clips"
              className="group flex items-center gap-3 rounded-xl border border-border bg-card p-3.5 transition hover:border-primary/30"
            >
              <span className="flex size-9 items-center justify-center rounded-xl bg-blue-500/10 text-blue-500">
                <Scissors className="size-4" />
              </span>
              <div className="flex-1">
                <p className="text-[12.5px] font-semibold">{dict.clips.title}</p>
                <p className="text-[10.5px] text-muted-foreground">{dict.clips.subtitle}</p>
              </div>
              <ArrowRight className="size-4 text-muted-foreground transition group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>
      </div>

      <SectionCard
        className="mt-5"
        title={dict.dashboard.activityHistory}
        action={
          <Button asChild variant="ghost" size="sm" className="h-8 text-[11.5px]">
            <Link href="/dashboard/projects">
              {dict.projects.title} <ArrowUpRight className="size-3.5" />
            </Link>
          </Button>
        }
        contentClassName="p-2"
      >
        {activity.length === 0 ? (
          <p className="px-3 py-6 text-center text-[12px] text-muted-foreground">{dict.dashboard.noActivity}</p>
        ) : (
          <div className="divide-y divide-border/70">
            {activity.map((entry) => (
              <div key={entry.id} className="flex items-center gap-3 px-3 py-2.5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/8 text-primary">
                  <Activity className="size-3.5" />
                </span>
                <p className="min-w-0 flex-1 truncate text-[12px]">{entry.message}</p>
                <span className="shrink-0 text-[10px] text-muted-foreground">
                  {timeAgo(entry.created_at, locale)}
                </span>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard
        className="mt-5"
        title={dict.dashboard.recentClips}
        action={
          <Button asChild variant="ghost" size="sm" className="h-8 text-[11.5px]">
            <Link href="/dashboard/clips">
              {dict.common.viewAll} <ArrowUpRight className="size-3.5" />
            </Link>
          </Button>
        }
        contentClassName="p-4"
      >
        {stats.recentClips.length === 0 ? (
          <EmptyState
            icon={<Scissors />}
            title={dict.clips.empty}
            description={dict.dashboard.noClips}
            className="border-0 bg-transparent py-8"
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {stats.recentClips.map((clip) => {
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
                      <img src={thumb} alt="" className="size-full object-cover transition duration-300 group-hover:scale-[1.03]" loading="lazy" />
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                    <div className="absolute bottom-2 left-2 rounded-md bg-black/55 px-1.5 py-0.5 text-[9px] font-semibold text-white backdrop-blur">
                      {formatDuration(clip.duration_seconds)} · {clip.aspect_ratio}
                    </div>
                    <div className="absolute right-2 top-2">
                      <ScoreRing score={clip.virality_score} size={30} strokeWidth={3} className="[&_span]:text-white" />
                    </div>
                  </div>
                  <div className="p-2.5">
                    <p className="truncate text-[12px] font-semibold">{clip.title}</p>
                    <div className="mt-1.5 flex items-center justify-between">
                      <span className="truncate text-[10px] text-muted-foreground">{clip.project_title}</span>
                      <ClipStatusBadge status={clip.status} />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
