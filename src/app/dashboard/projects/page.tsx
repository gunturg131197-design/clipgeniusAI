import Link from "next/link";
import { ArrowLeft, ArrowRight, Clapperboard, FolderKanban, PlusCircle, Search } from "lucide-react";
import { requireAuth } from "@/lib/auth/guards";
import { countProjects, listProjects } from "@/lib/repos/projects";
import { getServerI18n } from "@/lib/i18n/server";
import { formatDate } from "@/lib/utils";
import { storageUrl } from "@/lib/storage";
import { PageHeader } from "@/components/dashboard/ui";
import { ProjectStatusBadge } from "@/components/dashboard/status-badge";
import { ProjectActions } from "@/components/projects/project-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string }>;
}) {
  const auth = await requireAuth();
  const { status = "all", q = "", page = "1" } = await searchParams;
  const { locale, dict } = await getServerI18n();
  const currentPage = Math.max(1, Number(page) || 1);
  const limit = 12;
  const projects = listProjects(auth.user.id, {
    status,
    search: q || undefined,
    limit,
    offset: (currentPage - 1) * limit,
  });
  const total = countProjects(auth.user.id, status);
  const totalPages = Math.max(1, Math.ceil(total / limit));

  const tabs = [
    { value: "all", label: dict.common.all },
    { value: "ready", label: dict.common.ready },
    { value: "analyzing", label: dict.jobs.running },
    { value: "queued", label: dict.jobs.queued },
    { value: "failed", label: dict.common.failed },
  ];

  function hrefFor(nextStatus: string, nextPage = 1) {
    const params = new URLSearchParams();
    if (nextStatus !== "all") params.set("status", nextStatus);
    if (q) params.set("q", q);
    if (nextPage > 1) params.set("page", String(nextPage));
    const query = params.toString();
    return `/dashboard/projects${query ? `?${query}` : ""}`;
  }

  return (
    <div>
      <PageHeader
        title={dict.projects.title}
        description={dict.projects.subtitle}
        actions={
          <Button asChild variant="gradient" size="sm">
            <Link href="/dashboard/new">
              <PlusCircle className="size-4" />
              {dict.projects.newProject}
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
        </div>
        <form action="/dashboard/projects" method="get" className="relative w-full sm:w-64">
          {status !== "all" ? <input type="hidden" name="status" value={status} /> : null}
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/60" />
          <Input
            name="q"
            defaultValue={q}
            placeholder={dict.projects.searchPlaceholder}
            className="h-9 pl-9 text-[12.5px]"
          />
        </form>
      </div>

      {projects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban />}
          title={dict.projects.empty}
          description={dict.projects.emptyDesc}
          action={
            <Button asChild variant="gradient" size="sm">
              <Link href="/dashboard/new">
                <PlusCircle className="size-4" /> {dict.projects.newProject}
              </Link>
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {projects.map((project) => {
              const thumb = storageUrl(project.thumbnail_path);
              return (
                <div
                  key={project.id}
                  className="group overflow-hidden rounded-2xl border border-border bg-card transition hover:border-primary/30 hover:shadow-soft"
                >
                  <Link href={`/dashboard/projects/${project.id}`} className="block">
                    <div className="relative aspect-video overflow-hidden bg-[linear-gradient(135deg,#2e1065,#4c1d95,#1e3a8a)]">
                      {thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={thumb}
                          alt=""
                          className="size-full object-cover transition duration-500 group-hover:scale-[1.03]"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex size-full items-center justify-center">
                          <Clapperboard className="size-8 text-white/40" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                      <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                        <span className="rounded-md bg-black/55 px-1.5 py-0.5 text-[9.5px] font-semibold text-white backdrop-blur">
                          {project.aspect_ratio}
                        </span>
                      </div>
                    </div>
                  </Link>

                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <Link href={`/dashboard/projects/${project.id}`} className="min-w-0 flex-1">
                        <h3 className="truncate text-[13.5px] font-semibold hover:text-primary">{project.title}</h3>
                        <p className="mt-1 text-[10.5px] text-muted-foreground">
                          {formatDate(project.created_at, locale === "id" ? "id-ID" : "en-US")}
                        </p>
                      </Link>
                      <ProjectActions projectId={project.id} />
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <Badge variant="outline" className="text-[9.5px]">
                          {project.clips_requested} target
                        </Badge>
                      </div>
                      <ProjectStatusBadge status={project.status} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {totalPages > 1 ? (
            <div className="mt-6 flex items-center justify-between">
              <p className="text-[11.5px] text-muted-foreground">
                {total} {dict.projects.title.toLowerCase()} · {currentPage}/{totalPages}
              </p>
              <div className="flex gap-2">
                <Button
                  asChild={currentPage > 1}
                  variant="outline"
                  size="sm"
                  disabled={currentPage <= 1}
                  className="h-8"
                >
                  {currentPage > 1 ? (
                    <Link href={hrefFor(status, currentPage - 1)}>
                      <ArrowLeft className="size-3.5" /> {dict.common.previous}
                    </Link>
                  ) : (
                    <span>
                      <ArrowLeft className="size-3.5" /> {dict.common.previous}
                    </span>
                  )}
                </Button>
                <Button
                  asChild={currentPage < totalPages}
                  variant="outline"
                  size="sm"
                  disabled={currentPage >= totalPages}
                  className="h-8"
                >
                  {currentPage < totalPages ? (
                    <Link href={hrefFor(status, currentPage + 1)}>
                      {dict.common.next} <ArrowRight className="size-3.5" />
                    </Link>
                  ) : (
                    <span>
                      {dict.common.next} <ArrowRight className="size-3.5" />
                    </span>
                  )}
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
