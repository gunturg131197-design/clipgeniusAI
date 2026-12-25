"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Captions,
  Check,
  Download,
  Film,
  Loader2,
  RotateCcw,
  Save,
  Sparkles,
  Type,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Field, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Slider, Switch, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/controls";
import { cn, clamp, formatDuration, formatTimecode } from "@/lib/utils";
import {
  DEFAULT_SUBTITLE_SETTINGS,
  SUBTITLE_PRESETS,
} from "@/lib/media/subtitles";
import type { AspectRatio, SubtitleSettings } from "@/lib/types";
import { ScoreRing } from "@/components/ui/score-ring";

export interface EditorClip {
  id: string;
  title: string;
  start: number;
  end: number;
  aspect: AspectRatio;
  status: string;
  renderedUrl: string | null;
  thumbnailUrl: string | null;
  captionText: string | null;
  viralityScore: number;
}

export interface EditorSource {
  url: string | null;
  duration: number;
  width: number;
  height: number;
  hasAudio: boolean;
  originalName: string | null;
}

export interface EditorSegment {
  id: number;
  start: number;
  end: number;
  text: string;
  speaker?: string;
}

export interface ActiveRenderJob {
  id: string;
  status: string;
  stage: string;
  progress: number;
  error?: string | null;
}

const FONTS = ["Arial", "Arial Black", "Verdana", "Trebuchet MS", "Segoe UI", "Georgia", "Impact", "Courier New"];

const ANIMATIONS = [
  { id: "none", label: "Tanpa" },
  { id: "fade", label: "Fade" },
  { id: "pop", label: "Pop" },
  { id: "karaoke", label: "Karaoke" },
];

export function ClipEditor({
  clip,
  source,
  segments,
  subtitleSettings,
  projectId,
  projectTitle,
  initialJob,
}: {
  clip: EditorClip;
  source: EditorSource;
  segments: EditorSegment[];
  subtitleSettings: SubtitleSettings;
  projectId: string;
  projectTitle: string;
  initialJob: ActiveRenderJob | null;
}) {
  const { dict, locale } = useI18n();
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);

  const [title, setTitle] = useState(clip.title);
  const [start, setStart] = useState(clip.start);
  const [end, setEnd] = useState(clip.end);
  const [aspect, setAspect] = useState<AspectRatio>(clip.aspect);
  const [settings, setSettings] = useState<SubtitleSettings>(subtitleSettings);
  const [overrides, setOverrides] = useState<Record<string, string>>(subtitleSettings.overrides ?? {});
  const [captionText, setCaptionText] = useState(clip.captionText ?? "");
  const [framing, setFraming] = useState<"fill" | "fit">("fill");
  const [focusX, setFocusX] = useState(0.5);
  const [trimSilence, setTrimSilence] = useState(false);
  const [mute, setMute] = useState(false);
  const [normalize, setNormalize] = useState(false);
  const [subtitlesEnabled, setSubtitlesEnabled] = useState(true);
  const [resolution, setResolution] = useState<"720p" | "1080p">("1080p");
  const [saving, setSaving] = useState(false);
  const [rendering, setRendering] = useState(Boolean(initialJob));
  const [job, setJob] = useState<ActiveRenderJob | null>(initialJob);
  const [previewMode, setPreviewMode] = useState<"rendered" | "source">(clip.renderedUrl ? "rendered" : "source");
  const [currentTime, setCurrentTime] = useState(clip.start);
  const [dirty, setDirty] = useState(false);
  const [tab, setTab] = useState("trim");

  const duration = Math.max(0, end - start);
  const clipSegments = useMemo(
    () => segments.filter((segment) => segment.end > start && segment.start < end),
    [segments, start, end],
  );

  const activePreviewText = useMemo(() => {
    const visible = clipSegments.filter((segment) => segment.start <= currentTime && segment.end >= currentTime);
    if (visible.length > 0) {
      return visible.map((segment) => overrides[String(segment.id)] ?? segment.text).join(" ");
    }
    const first = clipSegments[0];
    return first ? overrides[String(first.id)] ?? first.text : "";
  }, [clipSegments, currentTime, overrides]);

  function markDirty() {
    setDirty(true);
  }

  function updateSettings(patch: Partial<SubtitleSettings>) {
    setSettings((current) => ({ ...current, ...patch }));
    markDirty();
  }

  function applyPreset(preset: string) {
    const definition = SUBTITLE_PRESETS[preset];
    setSettings((current) => ({
      ...DEFAULT_SUBTITLE_SETTINGS,
      ...(definition?.settings ?? {}),
      preset,
      overrides: current.overrides,
    }));
    markDirty();
  }

  const save = useCallback(
    async (silent = false) => {
      const payloadSettings = { ...settings, overrides };
      const response = await fetch(`/api/clips/${clip.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || clip.title,
          startSeconds: start,
          endSeconds: end,
          aspectRatio: aspect,
          subtitleSettings: payloadSettings,
          captionText,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        if (!silent) toast.error(data.error || dict.common.somethingWrong);
        return false;
      }
      setDirty(false);
      if (!silent) toast.success(dict.editor.changesSaved);
      return true;
    },
    [aspect, captionText, clip.id, clip.title, dict, end, overrides, settings, start, title],
  );

  useEffect(() => {
    if (!job || job.status === "completed" || job.status === "failed") return;
    const interval = setInterval(async () => {
      try {
        const response = await fetch(`/api/jobs/${job.id}`);
        const data = (await response.json()) as { job?: { status: string; stage: string; progress: number; error?: string } };
        if (data.job) {
          setJob({ ...data.job, id: job.id });
          if (data.job.status === "completed") {
            toast.success(dict.editor.renderSuccess);
            setRendering(false);
            router.refresh();
            setPreviewMode("rendered");
          }
          if (data.job.status === "failed") {
            toast.error(data.job.error || dict.editor.renderFailed);
            setRendering(false);
          }
        }
      } catch {
        // keep polling
      }
    }, 1600);
    return () => clearInterval(interval);
  }, [job, router, dict]);

  async function render() {
    if (end - start < 3) {
      toast.error(dict.editor.tooShort);
      return;
    }
    setRendering(true);
    const saved = await save(true);
    if (!saved) {
      setRendering(false);
      return;
    }
    try {
      const response = await fetch(`/api/clips/${clip.id}/render`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resolution,
          framing,
          focusX,
          trimSilence,
          mute,
          normalizeAudio: normalize,
          subtitlesEnabled,
        }),
      });
      const data = (await response.json()) as { jobId?: string; error?: string; cost?: number };
      if (!response.ok || !data.jobId) {
        toast.error(data.error || dict.editor.renderFailed);
        setRendering(false);
        return;
      }
      setJob({ id: data.jobId, status: "queued", stage: dict.jobs.queued, progress: 0 });
      toast.success(locale === "id" ? "Render dimulai." : "Render started.");
    } catch {
      toast.error(dict.common.somethingWrong);
      setRendering(false);
    }
  }

  function seekStart() {
    if (videoRef.current) {
      videoRef.current.currentTime = start;
      setCurrentTime(start);
      void videoRef.current.play();
    }
  }

  const previewHeight =
    aspect === "9:16" ? "aspect-[9/16] max-h-[520px]" : aspect === "1:1" ? "aspect-square max-h-[460px]" : "aspect-video";

  const subtitleStyle: React.CSSProperties = {
    fontFamily: settings.font,
    fontSize: `${Math.max(12, (settings.fontSize / 1920) * 620)}px`,
    color: settings.primaryColor,
    fontWeight: settings.bold ? 800 : 500,
    textTransform: settings.uppercase ? "uppercase" : "none",
    WebkitTextStroke: `${Math.max(1, (settings.fontSize / 1920) * 3)}px ${settings.outlineColor}`,
    paintOrder: "stroke fill",
    background: settings.background ? "rgba(10,5,20,0.72)" : "transparent",
    padding: settings.background ? "0.15em 0.35em" : undefined,
    borderRadius: settings.background ? "0.15em" : undefined,
    textShadow: settings.background ? "none" : "0 2px 12px rgba(0,0,0,0.55)",
  } as React.CSSProperties;

  return (
    <div>
      <div className="mb-4 flex items-center gap-2 text-[11.5px]">
        <Link
          href={`/dashboard/projects/${projectId}`}
          className="inline-flex items-center gap-1.5 font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" /> {dict.editor.backToProject}
        </Link>
        <span className="text-muted-foreground/40">/</span>
        <span className="truncate text-muted-foreground">{projectTitle}</span>
      </div>

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <Input
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              markDirty();
            }}
            className="h-10 max-w-xl text-[16px] font-semibold"
            aria-label={dict.editor.clipTitle}
          />
          <ScoreRing score={clip.viralityScore} size={42} strokeWidth={4} className="hidden sm:inline-flex" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{aspect}</Badge>
          {dirty ? <Badge variant="warning">{locale === "id" ? "Belum tersimpan" : "Unsaved"}</Badge> : null}
          <Button variant="outline" size="sm" onClick={() => save()} loading={saving}>
            <Save className="size-4" /> {dict.editor.saveChanges}
          </Button>
          <Button variant="gradient" size="sm" onClick={render} loading={rendering} disabled={rendering}>
            <Wand2 className="size-4" /> {rendering ? dict.editor.rendering : dict.editor.render}
          </Button>
        </div>
      </div>

      {job && job.status !== "completed" ? (
        <div className="mb-4 rounded-2xl border border-primary/25 bg-primary/[0.04] p-4">
          <div className="flex items-center gap-2">
            {job.status === "failed" ? (
              <Badge variant="destructive">{dict.jobs.failed}</Badge>
            ) : (
              <Loader2 className="size-4 animate-spin text-primary" />
            )}
            <span className="text-[12.5px] font-semibold">
              {dict.jobs.render} · {Math.round(job.progress)}%
            </span>
            <span className="ml-auto text-[11px] text-muted-foreground">{job.stage}</span>
          </div>
          <Progress value={job.progress} className="mt-2" />
          {job.error ? <p className="mt-2 text-[11px] text-destructive">{job.error}</p> : null}
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[1.45fr_1fr]">
        <div className="space-y-4">
          <section className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[12px] font-semibold">{dict.editor.preview}</span>
                <Badge variant="outline">{aspect}</Badge>
              </div>
              <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/50 p-0.5 text-[10.5px]">
                {clip.renderedUrl ? (
                  <button
                    type="button"
                    onClick={() => setPreviewMode("rendered")}
                    className={cn("rounded-md px-2 py-1 font-medium", previewMode === "rendered" ? "bg-card shadow-sm" : "text-muted-foreground")}
                  >
                    {locale === "id" ? "Hasil render" : "Rendered"}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setPreviewMode("source")}
                  className={cn("rounded-md px-2 py-1 font-medium", previewMode === "source" ? "bg-card shadow-sm" : "text-muted-foreground")}
                >
                  {locale === "id" ? "Sumber" : "Source"}
                </button>
              </div>
            </div>

            <div className="flex justify-center bg-[#07050d] p-3 sm:p-4">
              <div className={cn("relative w-full overflow-hidden rounded-xl bg-black", previewHeight, aspect === "16:9" ? "max-w-[640px]" : "max-w-[380px]")}>
                {previewMode === "rendered" && clip.renderedUrl ? (
                  <video key={clip.renderedUrl} src={clip.renderedUrl} controls poster={clip.thumbnailUrl ?? undefined} className="size-full object-contain" />
                ) : source.url ? (
                  <>
                    <video
                      ref={videoRef}
                      src={source.url}
                      controls
                      preload="metadata"
                      className="size-full object-contain"
                      onLoadedMetadata={(event) => {
                        event.currentTarget.currentTime = Math.min(start + 0.1, source.duration);
                        setCurrentTime(start);
                      }}
                      onTimeUpdate={(event) => {
                        const time = event.currentTarget.currentTime;
                        setCurrentTime(time);
                        if (time >= end && !event.currentTarget.paused) {
                          event.currentTarget.pause();
                        }
                      }}
                    />
                    {subtitlesEnabled && activePreviewText ? (
                      <div
                        className={cn(
                          "pointer-events-none absolute inset-x-2 flex",
                          settings.position === "top" ? "top-[8%]" : settings.position === "middle" ? "top-1/2 -translate-y-1/2" : "bottom-[9%]",
                        )}
                      >
                        <p className="w-full text-center leading-tight" style={subtitleStyle}>
                          {activePreviewText}
                        </p>
                      </div>
                    ) : null}
                    <div className="absolute inset-x-0 bottom-0 h-1 bg-white/10">
                      <div
                        className="h-full bg-primary"
                        style={{ width: `${Math.min(100, (currentTime / Math.max(1, source.duration)) * 100)}%` }}
                      />
                    </div>
                  </>
                ) : (
                  <div className="flex size-full items-center justify-center text-[11.5px] text-white/50">
                    {dict.editor.noPreview}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2.5 text-[10.5px] text-muted-foreground">
              <span>
                {formatTimecode(start)} → {formatTimecode(end)} · {formatDuration(duration)}
              </span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={seekStart} className="font-semibold text-primary hover:underline">
                  {locale === "id" ? "Putar dari awal klip" : "Play from clip start"}
                </button>
                {clip.renderedUrl ? (
                  <a href={`/api/clips/${clip.id}/download`} className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
                    <Download className="size-3" /> MP4
                  </a>
                ) : null}
                <a href={`/api/clips/${clip.id}/srt`} className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
                  <Captions className="size-3" /> SRT
                </a>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[13px] font-semibold">{dict.editor.timeline}</h2>
              <span className="text-[10.5px] tabular-nums text-muted-foreground">
                {formatDuration(source.duration)}
              </span>
            </div>
            <div className="relative mt-3 h-9 overflow-hidden rounded-lg bg-muted">
              <div
                className="absolute inset-y-0 rounded-md bg-[linear-gradient(90deg,rgba(124,58,237,0.35),rgba(37,99,235,0.35))] ring-1 ring-primary/50"
                style={{
                  left: `${(start / Math.max(1, source.duration)) * 100}%`,
                  width: `${(duration / Math.max(1, source.duration)) * 100}%`,
                }}
              />
              <div
                className="absolute inset-y-0 w-px bg-white/80"
                style={{ left: `${(currentTime / Math.max(1, source.duration)) * 100}%` }}
              />
              <div className="absolute inset-0 flex items-center justify-center text-[10px] font-medium text-muted-foreground">
                {formatDuration(start)} — {formatDuration(end)}
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium">{dict.editor.start}</span>
                  <span className="font-mono text-muted-foreground">{formatTimecode(start)}</span>
                </div>
                <Slider
                  className="mt-2"
                  min={0}
                  max={Math.max(1, source.duration)}
                  step={0.1}
                  value={[start]}
                  onValueChange={([value]) => {
                    const next = Math.min(value, end - 3);
                    setStart(Number(Math.max(0, next).toFixed(2)));
                    markDirty();
                  }}
                />
                <Input
                  type="number"
                  step={0.1}
                  min={0}
                  max={end - 3}
                  value={start}
                  onChange={(event) => {
                    setStart(clamp(Number(event.target.value), 0, end - 3));
                    markDirty();
                  }}
                  className="mt-2 h-9 text-[12px]"
                />
              </div>
              <div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium">{dict.editor.end}</span>
                  <span className="font-mono text-muted-foreground">{formatTimecode(end)}</span>
                </div>
                <Slider
                  className="mt-2"
                  min={0}
                  max={Math.max(1, source.duration)}
                  step={0.1}
                  value={[end]}
                  onValueChange={([value]) => {
                    const next = Math.max(value, start + 3);
                    setEnd(Number(Math.min(next, source.duration).toFixed(2)));
                    markDirty();
                  }}
                />
                <Input
                  type="number"
                  step={0.1}
                  min={start + 3}
                  max={source.duration}
                  value={end}
                  onChange={(event) => {
                    setEnd(clamp(Number(event.target.value), start + 3, source.duration));
                    markDirty();
                  }}
                  className="mt-2 h-9 text-[12px]"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium">{dict.editor.aspect}</span>
              {(["9:16", "1:1", "16:9"] as AspectRatio[]).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setAspect(value);
                    markDirty();
                  }}
                  className={cn(
                    "rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition",
                    aspect === value ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground",
                  )}
                >
                  {value}
                </button>
              ))}
            </div>
          </section>

          {clipSegments.length > 0 ? (
            <section className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-[13px] font-semibold">
                  <Type className="size-3.5 text-primary" />
                  {dict.editor.subtitleText}
                </h2>
                <span className="text-[10px] text-muted-foreground">{clipSegments.length} segmen</span>
              </div>
              <div className="thin-scrollbar mt-3 max-h-[320px] space-y-2 overflow-y-auto pr-1">
                {clipSegments.map((segment) => {
                  const value = overrides[String(segment.id)] ?? segment.text;
                  return (
                    <div key={segment.id} className="rounded-lg border border-border bg-surface-1/50 p-2">
                      <div className="mb-1 flex items-center justify-between text-[9.5px] text-muted-foreground">
                        <span className="font-mono">{formatTimecode(segment.start).slice(3, 8)} — {formatTimecode(segment.end).slice(3, 8)}</span>
                        {overrides[String(segment.id)] !== undefined ? (
                          <button
                            type="button"
                            onClick={() => {
                              setOverrides((current) => {
                                const next = { ...current };
                                delete next[String(segment.id)];
                                return next;
                              });
                              markDirty();
                            }}
                            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                          >
                            <RotateCcw className="size-2.5" /> Reset
                          </button>
                        ) : null}
                      </div>
                      <Textarea
                        value={value}
                        rows={2}
                        onChange={(event) => {
                          const nextText = event.target.value;
                          setOverrides((current) => {
                            const next = { ...current };
                            if (nextText === segment.text) delete next[String(segment.id)];
                            else next[String(segment.id)] = nextText;
                            return next;
                          });
                          markDirty();
                        }}
                        className="min-h-[52px] text-[12px]"
                      />
                    </div>
                  );
                })}
              </div>
              <p className="mt-2 text-[10px] text-muted-foreground">
                {locale === "id"
                  ? "Teks ini dipakai saat render subtitle. Perubahan hanya berlaku untuk klip ini."
                  : "This text is used when burning subtitles. Changes apply to this clip only."}
              </p>
            </section>
          ) : null}
        </div>

        <div className="space-y-4 xl:sticky xl:top-24 xl:self-start">
          <section className="rounded-2xl border border-border bg-card p-4">
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList className="w-full">
                <TabsTrigger value="trim" className="flex-1 text-[11.5px]">{dict.editor.trim}</TabsTrigger>
                <TabsTrigger value="subtitle" className="flex-1 text-[11.5px]">{dict.editor.subtitle}</TabsTrigger>
                <TabsTrigger value="audio" className="flex-1 text-[11.5px]">{dict.editor.audio}</TabsTrigger>
                <TabsTrigger value="export" className="flex-1 text-[11.5px]">{dict.editor.resolution}</TabsTrigger>
              </TabsList>

              <TabsContent value="trim" className="space-y-4">
                <Field label={dict.editor.clipTitle}>
                  <Input value={title} onChange={(event) => { setTitle(event.target.value); markDirty(); }} />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label={dict.editor.start}>
                    <Input
                      type="number"
                      step={0.1}
                      value={start}
                      onChange={(event) => { setStart(clamp(Number(event.target.value), 0, end - 3)); markDirty(); }}
                      className="h-10"
                    />
                  </Field>
                  <Field label={dict.editor.end}>
                    <Input
                      type="number"
                      step={0.1}
                      value={end}
                      onChange={(event) => { setEnd(clamp(Number(event.target.value), start + 3, source.duration)); markDirty(); }}
                      className="h-10"
                    />
                  </Field>
                </div>
                <div className="rounded-lg bg-muted/50 px-3 py-2 text-[11px] text-muted-foreground">
                  {dict.editor.duration}: <span className="font-semibold text-foreground">{formatDuration(duration)}</span>
                </div>
                <Field label={dict.editor.framing}>
                  <Select value={framing} onChange={(event) => setFraming(event.target.value as "fill" | "fit")}>
                    <option value="fill">{dict.editor.fill}</option>
                    <option value="fit">{dict.editor.fit}</option>
                  </Select>
                </Field>
                {framing === "fill" ? (
                  <div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium">{locale === "id" ? "Fokus horizontal" : "Horizontal focus"}</span>
                      <span className="text-muted-foreground">{Math.round(focusX * 100)}%</span>
                    </div>
                    <Slider
                      className="mt-2"
                      min={0}
                      max={1}
                      step={0.05}
                      value={[focusX]}
                      onValueChange={([value]) => setFocusX(value)}
                    />
                  </div>
                ) : null}
              </TabsContent>

              <TabsContent value="subtitle" className="space-y-4">
                <div className="flex items-center justify-between rounded-lg border border-border bg-surface-1/60 px-3 py-2">
                  <span className="text-[12px] font-medium">{subtitlesEnabled ? dict.editor.subtitlesEnabled : dict.editor.subtitlesDisabled}</span>
                  <Switch checked={subtitlesEnabled} onCheckedChange={setSubtitlesEnabled} />
                </div>

                <div>
                  <p className="mb-2 text-[11px] font-medium">{dict.editor.style}</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {Object.entries(SUBTITLE_PRESETS).map(([key, preset]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => applyPreset(key)}
                        className={cn(
                          "rounded-lg border px-1.5 py-2 text-[10.5px] font-semibold transition",
                          settings.preset === key ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Field label={dict.editor.font}>
                    <Select value={settings.font} onChange={(event) => updateSettings({ font: event.target.value })} className="h-9 text-[11.5px]">
                      {FONTS.map((font) => (
                        <option key={font} value={font}>{font}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label={dict.editor.position}>
                    <Select
                      value={settings.position}
                      onChange={(event) => updateSettings({ position: event.target.value as SubtitleSettings["position"] })}
                      className="h-9 text-[11.5px]"
                    >
                      <option value="top">{dict.editor.top}</option>
                      <option value="middle">{dict.editor.middle}</option>
                      <option value="bottom">{dict.editor.bottom}</option>
                    </Select>
                  </Field>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium">{dict.editor.fontSize}</span>
                    <span className="text-muted-foreground">{settings.fontSize}px</span>
                  </div>
                  <Slider
                    className="mt-2"
                    min={24}
                    max={110}
                    step={1}
                    value={[settings.fontSize]}
                    onValueChange={([value]) => updateSettings({ fontSize: value })}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: "primaryColor" as const, label: dict.editor.color },
                    { key: "highlightColor" as const, label: dict.editor.highlight },
                    { key: "outlineColor" as const, label: dict.editor.outline },
                  ].map((item) => (
                    <div key={item.key}>
                      <p className="mb-1 text-[10px] font-medium">{item.label}</p>
                      <div className="flex items-center gap-1.5 rounded-lg border border-border p-1">
                        <input
                          type="color"
                          value={settings[item.key]}
                          onChange={(event) => updateSettings({ [item.key]: event.target.value })}
                          className="size-6 cursor-pointer rounded"
                          aria-label={item.label}
                        />
                        <span className="font-mono text-[9px] uppercase text-muted-foreground">{settings[item.key].replace("#", "")}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Field label={dict.editor.animation}>
                    <Select
                      value={settings.animation}
                      onChange={(event) => updateSettings({ animation: event.target.value as SubtitleSettings["animation"] })}
                      className="h-9 text-[11.5px]"
                    >
                      {ANIMATIONS.map((item) => (
                        <option key={item.id} value={item.id}>{item.label}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label={locale === "id" ? "Kata per baris" : "Words per line"}>
                    <Input
                      type="number"
                      min={1}
                      max={8}
                      value={settings.maxWordsPerLine}
                      onChange={(event) => updateSettings({ maxWordsPerLine: clamp(Number(event.target.value), 1, 8) })}
                      className="h-9 text-[11.5px]"
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: "bold" as const, label: dict.editor.bold },
                    { key: "uppercase" as const, label: dict.editor.uppercase },
                    { key: "background" as const, label: dict.editor.background },
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => updateSettings({ [item.key]: !settings[item.key] })}
                      className={cn(
                        "rounded-lg border px-1.5 py-1.5 text-[10px] font-semibold transition",
                        settings[item.key] ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground",
                      )}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </TabsContent>

              <TabsContent value="audio" className="space-y-3">
                {[
                  { key: "mute", label: dict.editor.mute, value: mute, set: setMute },
                  { key: "normalize", label: dict.editor.normalize, value: normalize, set: setNormalize },
                  { key: "silence", label: locale === "id" ? "Potong jeda di awal & akhir" : "Trim silence at edges", value: trimSilence, set: setTrimSilence },
                ].map((row) => (
                  <div key={row.key} className="flex items-center justify-between rounded-lg border border-border bg-surface-1/60 px-3 py-2.5">
                    <span className="text-[12px] font-medium">{row.label}</span>
                    <Switch checked={row.value} onCheckedChange={row.set} disabled={!source.hasAudio && row.key !== "silence"} />
                  </div>
                ))}
                {!source.hasAudio ? (
                  <p className="text-[10.5px] text-muted-foreground">
                    {locale === "id" ? "Video sumber tidak memiliki audio." : "The source video has no audio."}
                  </p>
                ) : null}
                <div className="rounded-lg bg-muted/50 p-3 text-[10.5px] leading-relaxed text-muted-foreground">
                  {locale === "id"
                    ? "Normalisasi volume memakai loudnorm FFmpeg dan sedikit menambah waktu render. Potong jeda hanya menyentuh bagian awal dan akhir klip agar subtitle tetap sinkron."
                    : "Volume normalisation uses FFmpeg loudnorm and adds a little render time. Silence trimming only touches the clip edges so subtitles stay in sync."}
                </div>
              </TabsContent>

              <TabsContent value="export" className="space-y-4">
                <Field label={dict.editor.resolution}>
                  <div className="grid grid-cols-2 gap-2">
                    {(["720p", "1080p"] as const).map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setResolution(value)}
                        className={cn(
                          "rounded-lg border px-2 py-2 text-left transition",
                          resolution === value ? "border-primary bg-primary/10" : "border-border",
                        )}
                      >
                        <span className="block text-[12px] font-semibold">{value}</span>
                        <span className="block text-[9.5px] text-muted-foreground">
                          {value === "1080p" ? "Full HD" : "HD"}
                        </span>
                      </button>
                    ))}
                  </div>
                </Field>

                <div className="space-y-1.5 rounded-lg border border-border bg-surface-1/60 p-3 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{dict.editor.resolution}</span>
                    <span className="font-medium">{resolution} · {aspect}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{dict.editor.duration}</span>
                    <span className="font-medium">{formatDuration(duration)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{locale === "id" ? "Subtitle" : "Subtitles"}</span>
                    <span className="font-medium">{subtitlesEnabled ? dict.editor.subtitlesEnabled : dict.editor.subtitlesDisabled}</span>
                  </div>
                </div>

                <Button variant="gradient" className="w-full" onClick={render} loading={rendering} disabled={rendering}>
                  <Film className="size-4" /> {dict.editor.render}
                </Button>

                <div className="grid grid-cols-2 gap-2">
                  <Button asChild variant="outline" size="sm" disabled={!clip.renderedUrl}>
                    {clip.renderedUrl ? (
                      <a href={`/api/clips/${clip.id}/download`}>
                        <Download className="size-3.5" /> MP4
                      </a>
                    ) : (
                      <span><Download className="size-3.5" /> MP4</span>
                    )}
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <a href={`/api/clips/${clip.id}/srt`}>
                      <Captions className="size-3.5" /> SRT
                    </a>
                  </Button>
                </div>
                <p className="text-[10.5px] leading-relaxed text-muted-foreground">{dict.editor.previewHint}</p>
              </TabsContent>
            </Tabs>
          </section>

          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="text-[12.5px] font-semibold">{dict.social.captionInstagram}</h2>
            <Textarea
              value={captionText}
              onChange={(event) => {
                setCaptionText(event.target.value);
                markDirty();
              }}
              rows={4}
              placeholder={dict.social.emptyDesc}
              className="mt-2 text-[11.5px]"
            />
            <Button asChild variant="ghost" size="sm" className="mt-2 h-8 px-0 text-[11px]">
              <Link href={`/dashboard/social?clipId=${clip.id}`}>
                <Sparkles className="size-3" /> {dict.social.generate}
              </Link>
            </Button>
          </section>
        </div>
      </div>
    </div>
  );
}
