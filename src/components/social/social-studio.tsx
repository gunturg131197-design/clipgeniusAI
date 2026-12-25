"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { Textarea, Field, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/controls";
import { Progress } from "@/components/ui/progress";
import { cn, formatDuration, timeAgo } from "@/lib/utils";
import type { CaptionKind } from "@/lib/types";

interface StudioClip {
  id: string;
  title: string;
  projectId: string;
  projectTitle: string;
  thumbnailUrl: string | null;
  duration: number;
  virality: number;
  captionText: string | null;
}

interface StudioCaption {
  id: string;
  clipId: string;
  kind: CaptionKind;
  content: string;
  provider: string;
  createdAt: string;
}

interface StudioPost {
  id: string;
  clipId: string;
  clipTitle: string;
  thumbnailUrl: string | null;
  platform: string;
  caption: string;
  hashtags: string | null;
  status: string;
  createdAt: string;
}

const KIND_ORDER: CaptionKind[] = [
  "instagram",
  "tiktok",
  "youtube_title",
  "youtube_description",
  "linkedin",
  "x_thread",
  "summary",
  "quote",
  "hashtags",
];

const PLATFORM_FOR_KIND: Partial<Record<CaptionKind, string>> = {
  instagram: "instagram",
  tiktok: "tiktok",
  youtube_title: "youtube",
  youtube_description: "youtube",
  linkedin: "linkedin",
  x_thread: "x",
  quote: "instagram",
  summary: "instagram",
  hashtags: "instagram",
};

export function SocialStudio({
  clips,
  captions,
  posts,
  defaultBrandVoice,
  demo,
  initialClipId,
}: {
  clips: StudioClip[];
  captions: StudioCaption[];
  posts: StudioPost[];
  defaultBrandVoice: string;
  demo: boolean;
  initialClipId?: string;
}) {
  const { dict, locale } = useI18n();
  const router = useRouter();
  const [selectedClipId, setSelectedClipId] = useState(
    initialClipId && clips.some((clip) => clip.id === initialClipId) ? initialClipId : clips[0]?.id ?? "",
  );
  const [kinds, setKinds] = useState<CaptionKind[]>(["instagram", "tiktok", "youtube_title", "hashtags"]);
  const [brandVoice, setBrandVoice] = useState(defaultBrandVoice);
  const [tone, setTone] = useState("");
  const [generating, setGenerating] = useState(false);
  const [job, setJob] = useState<{ id: string; progress: number; stage: string } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [savingKind, setSavingKind] = useState<string | null>(null);

  const selectedClip = clips.find((clip) => clip.id === selectedClipId);
  const clipCaptions = useMemo(() => {
    const map = new Map<CaptionKind, StudioCaption>();
    for (const caption of captions.filter((item) => item.clipId === selectedClipId)) {
      if (!map.has(caption.kind)) map.set(caption.kind, caption);
    }
    return map;
  }, [captions, selectedClipId]);

  useEffect(() => {
    if (!job) return;
    const interval = setInterval(async () => {
      try {
        const response = await fetch(`/api/jobs/${job.id}`);
        const data = (await response.json()) as { job?: { status: string; progress: number; stage: string; error?: string } };
        if (!data.job) return;
        setJob({ id: job.id, progress: data.job.progress, stage: data.job.stage });
        if (data.job.status === "completed") {
          toast.success(locale === "id" ? "Caption siap." : "Captions ready.");
          setJob(null);
          setGenerating(false);
          router.refresh();
        }
        if (data.job.status === "failed") {
          toast.error(data.job.error || dict.common.somethingWrong);
          setJob(null);
          setGenerating(false);
        }
      } catch {
        // keep polling
      }
    }, 1500);
    return () => clearInterval(interval);
  }, [job, router, dict, locale]);

  async function generate(kindsToUse: CaptionKind[] = kinds) {
    if (!selectedClip) return;
    setGenerating(true);
    try {
      const response = await fetch(`/api/clips/${selectedClip.id}/captions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kinds: kindsToUse,
          brandVoiceSample: brandVoice.trim() || undefined,
          tone: tone || undefined,
        }),
      });
      const data = (await response.json()) as { jobId?: string; error?: string };
      if (!response.ok || !data.jobId) {
        toast.error(data.error || dict.common.somethingWrong);
        setGenerating(false);
        return;
      }
      setJob({ id: data.jobId, progress: 5, stage: dict.jobs.queued });
    } catch {
      toast.error(dict.common.somethingWrong);
      setGenerating(false);
    }
  }

  async function copy(content: string, key: string) {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(key);
      toast.success(dict.common.copied);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      toast.error(dict.common.somethingWrong);
    }
  }

  async function savePost(caption: StudioCaption) {
    if (!selectedClip) return;
    setSavingKind(caption.kind);
    try {
      const platform = PLATFORM_FOR_KIND[caption.kind] ?? "instagram";
      const response = await fetch("/api/social", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clipId: selectedClip.id,
          platform,
          caption: caption.content,
          status: "draft",
        }),
      });
      if (!response.ok) throw new Error();
      toast.success(dict.social.savePost);
      router.refresh();
    } catch {
      toast.error(dict.common.somethingWrong);
    } finally {
      setSavingKind(null);
    }
  }

  async function updatePostStatus(id: string, status: string) {
    try {
      const response = await fetch(`/api/social/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) throw new Error();
      toast.success(dict.common.saved);
      router.refresh();
    } catch {
      toast.error(dict.common.somethingWrong);
    }
  }

  async function deletePost(id: string) {
    try {
      const response = await fetch(`/api/social/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error();
      router.refresh();
    } catch {
      toast.error(dict.common.somethingWrong);
    }
  }

  if (clips.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-surface-1/50 p-12 text-center">
        <Sparkles className="mx-auto size-6 text-primary" />
        <p className="mt-2 text-sm font-semibold">{dict.clips.empty}</p>
        <p className="mt-1 text-xs text-muted-foreground">{dict.social.emptyDesc}</p>
        <Button asChild variant="gradient" size="sm" className="mt-4">
          <Link href="/dashboard/clips">{dict.clips.title}</Link>
        </Button>
      </div>
    );
  }

  const kindLabel: Record<CaptionKind, string> = {
    instagram: dict.social.captionInstagram,
    tiktok: dict.social.captionTiktok,
    youtube_title: dict.social.youtubeTitle,
    youtube_description: dict.social.youtubeDescription,
    linkedin: dict.social.linkedin,
    x_thread: dict.social.xThread,
    summary: dict.social.summary,
    quote: dict.social.quote,
    hashtags: dict.social.hashtags,
  };

  return (
    <div className="space-y-5">
      {demo ? (
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-3 py-2 text-[11.5px] text-amber-700 dark:text-amber-300">
          {dict.social.demoNote}
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[14.5px] font-semibold">{dict.social.generate}</h2>
              <p className="mt-0.5 text-[11.5px] text-muted-foreground">{dict.social.subtitle}</p>
            </div>
            <Button variant="gradient" size="sm" onClick={() => generate()} loading={generating}>
              <Wand2 className="size-4" />
              {generating ? dict.social.generating : dict.social.generate}
            </Button>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-[1.2fr_0.8fr]">
            <Field label={dict.clips.project}>
              <Select value={selectedClipId} onChange={(event) => setSelectedClipId(event.target.value)}>
                {clips.map((clip) => (
                  <option key={clip.id} value={clip.id}>
                    {clip.title} · {formatDuration(clip.duration)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={dict.social.tone} hint={locale === "id" ? "Opsional" : "Optional"}>
              <Select value={tone} onChange={(event) => setTone(event.target.value)}>
                <option value="">{locale === "id" ? "Netral" : "Neutral"}</option>
                <option value="professional">Professional</option>
                <option value="friendly">{locale === "id" ? "Ramah & santai" : "Friendly"}</option>
                <option value="bold">{locale === "id" ? "Berani & tegas" : "Bold"}</option>
                <option value="inspirational">{locale === "id" ? "Inspiratif" : "Inspirational"}</option>
                <option value="educational">{locale === "id" ? "Edukatif" : "Educational"}</option>
              </Select>
            </Field>
          </div>

          <div className="mt-4">
            <p className="mb-1.5 text-[11.5px] font-medium">{dict.social.brandVoice}</p>
            <Textarea
              value={brandVoice}
              onChange={(event) => setBrandVoice(event.target.value)}
              rows={3}
              placeholder={dict.social.brandVoiceDesc}
              className="text-[11.5px]"
            />
            <p className="mt-1 text-[10px] text-muted-foreground">{dict.social.brandVoiceDesc}</p>
          </div>

          <div className="mt-4">
            <p className="mb-1.5 text-[11.5px] font-medium">{locale === "id" ? "Format yang dibuat" : "Formats to generate"}</p>
            <div className="flex flex-wrap gap-1.5">
              {KIND_ORDER.map((kind) => {
                const active = kinds.includes(kind);
                return (
                  <button
                    key={kind}
                    type="button"
                    onClick={() =>
                      setKinds((current) =>
                        current.includes(kind) ? current.filter((item) => item !== kind) : [...current, kind],
                      )
                    }
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-medium transition",
                      active
                        ? "border-primary/30 bg-primary/10 text-primary"
                        : "border-border text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {active ? <Check className="size-2.5" /> : null}
                    {kindLabel[kind]}
                  </button>
                );
              })}
            </div>
          </div>

          {job ? (
            <div className="mt-4 rounded-xl border border-primary/20 bg-primary/[0.04] p-3">
              <div className="flex items-center gap-2 text-[11.5px] font-medium">
                <Loader2 className="size-3.5 animate-spin text-primary" />
                {job.stage} · {Math.round(job.progress)}%
              </div>
              <Progress value={job.progress} className="mt-2 h-1.5" />
            </div>
          ) : null}
        </section>

        <section className="rounded-2xl border border-border bg-card p-4">
          <h2 className="text-[13px] font-semibold">{locale === "id" ? "Klip terpilih" : "Selected clip"}</h2>
          {selectedClip ? (
            <div className="mt-3 overflow-hidden rounded-xl border border-border">
              <div className="relative aspect-video bg-[linear-gradient(135deg,#2e1065,#4c1d95,#1e3a8a)]">
                {selectedClip.thumbnailUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={selectedClip.thumbnailUrl} alt="" className="size-full object-cover" />
                ) : null}
              </div>
              <div className="p-2.5">
                <p className="truncate text-[12px] font-semibold">{selectedClip.title}</p>
                <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{selectedClip.projectTitle}</p>
                <div className="mt-1.5 flex items-center justify-between">
                  <Badge variant="outline">{formatDuration(selectedClip.duration)}</Badge>
                  <Link href={`/dashboard/editor/${selectedClip.id}`} className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary hover:underline">
                    {dict.clips.openEditor} <ExternalLink className="size-2.5" />
                  </Link>
                </div>
              </div>
            </div>
          ) : null}
        </section>
      </div>

      <Tabs defaultValue="captions">
        <TabsList>
          <TabsTrigger value="captions">{locale === "id" ? "Hasil konten" : "Generated content"}</TabsTrigger>
          <TabsTrigger value="library">{dict.social.library} ({posts.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="captions">
          {clipCaptions.size === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-surface-1/50 p-10 text-center">
              <Sparkles className="mx-auto size-5 text-primary" />
              <p className="mt-2 text-[12.5px] font-semibold">{dict.social.empty}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">{dict.social.emptyDesc}</p>
            </div>
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {KIND_ORDER.filter((kind) => clipCaptions.has(kind)).map((kind) => {
                const caption = clipCaptions.get(kind)!;
                return (
                  <div key={kind} className="flex flex-col rounded-2xl border border-border bg-card p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[12.5px] font-semibold">{kindLabel[kind]}</h3>
                      <div className="flex items-center gap-0.5">
                        <Button variant="ghost" size="icon-sm" onClick={() => copy(caption.content, caption.id)} aria-label={dict.common.copy}>
                          {copied === caption.id ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => savePost(caption)}
                          loading={savingKind === caption.kind}
                          aria-label={dict.social.savePost}
                        >
                          <Send className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                    <pre className="mt-2 flex-1 whitespace-pre-wrap font-sans text-[11.5px] leading-relaxed text-foreground/85">
                      {caption.content}
                    </pre>
                    <div className="mt-2 flex items-center justify-between border-t border-border pt-2 text-[9.5px] text-muted-foreground">
                      <span>{caption.provider === "demo" ? "Demo AI" : "OpenAI"}</span>
                      <span>{timeAgo(caption.createdAt, locale)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="library">
          {posts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-surface-1/50 p-10 text-center text-[12px] text-muted-foreground">
              {dict.social.emptyDesc}
            </div>
          ) : (
            <div className="space-y-2.5">
              {posts.map((post) => (
                <div key={post.id} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 sm:flex-row sm:items-start">
                  <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-muted">
                    {post.thumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={post.thumbnailUrl} alt="" className="size-full object-cover" />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="blue" className="uppercase">{post.platform}</Badge>
                      <span className="truncate text-[11.5px] font-semibold">{post.clipTitle}</span>
                      <span className="text-[9.5px] text-muted-foreground">· {timeAgo(post.createdAt, locale)}</span>
                    </div>
                    <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-[11px] text-muted-foreground">{post.caption}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Select
                      value={post.status}
                      onChange={(event) => updatePostStatus(post.id, event.target.value)}
                      className="h-8 w-28 text-[10.5px]"
                    >
                      <option value="draft">{dict.common.draft}</option>
                      <option value="scheduled">{dict.social.scheduled}</option>
                      <option value="published">{dict.social.published}</option>
                    </Select>
                    <Button variant="ghost" size="icon-sm" onClick={() => deletePost(post.id)} aria-label={dict.common.delete}>
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
