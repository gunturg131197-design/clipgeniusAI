"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  Clapperboard,
  FileVideo,
  Info,
  Link as LinkIcon,
  Loader2,
  Sparkles,
  UploadCloud,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Field, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { cn, formatBytes, formatDuration } from "@/lib/utils";
import type { AspectRatio } from "@/lib/types";

const PLATFORMS = [
  { id: "tiktok", label: "TikTok" },
  { id: "instagram", label: "Instagram" },
  { id: "youtube", label: "YouTube" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "x", label: "X" },
] as const;

const ASPECTS: { value: AspectRatio; label: string; ratio: string; hint: string }[] = [
  { value: "9:16", label: "9:16", ratio: "w-5 h-9", hint: "TikTok · Reels · Shorts" },
  { value: "1:1", label: "1:1", ratio: "size-8", hint: "Feed" },
  { value: "16:9", label: "16:9", ratio: "w-11 h-6", hint: "YouTube" },
];

const LANGUAGES = [
  { id: "id", label: "Bahasa Indonesia" },
  { id: "en", label: "English" },
  { id: "ms", label: "Bahasa Melayu" },
  { id: "es", label: "Español" },
  { id: "pt", label: "Português" },
  { id: "fr", label: "Français" },
  { id: "de", label: "Deutsch" },
  { id: "ja", label: "日本語" },
  { id: "ko", label: "한국어" },
  { id: "zh", label: "中文" },
  { id: "ar", label: "العربية" },
  { id: "hi", label: "हिन्दी" },
];

interface VideoMeta {
  duration: number;
  width: number;
  height: number;
}

export function NewProjectWizard({
  maxUploadMb,
  aiDemo,
  defaultLocale,
}: {
  maxUploadMb: number;
  aiDemo: boolean;
  defaultLocale: string;
}) {
  const { dict, locale } = useI18n();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [sourceType, setSourceType] = useState<"upload" | "url">("upload");
  const [file, setFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [meta, setMeta] = useState<VideoMeta | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [language, setLanguage] = useState(defaultLocale === "en" ? "en" : "id");
  const [subtitleLanguage, setSubtitleLanguage] = useState(defaultLocale === "en" ? "en" : "id");
  const [aspect, setAspect] = useState<AspectRatio>("9:16");
  const [clipMin, setClipMin] = useState(20);
  const [clipMax, setClipMax] = useState(60);
  const [clipCount, setClipCount] = useState(8);
  const [platforms, setPlatforms] = useState<string[]>(["tiktok", "instagram", "youtube"]);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [phase, setPhase] = useState<"idle" | "creating" | "uploading" | "analyzing">("idle");

  const duration = meta?.duration ?? 0;

  const validateFile = useCallback(
    (candidate: File) => {
      const extension = candidate.name.split(".").pop()?.toLowerCase();
      if (!extension || !["mp4", "mov", "webm", "m4v"].includes(extension)) {
        setError(dict.newProject.invalidType);
        return false;
      }
      if (candidate.size > maxUploadMb * 1024 * 1024) {
        setError(dict.newProject.tooLarge);
        return false;
      }
      return true;
    },
    [dict, maxUploadMb],
  );

  const handleFile = useCallback(
    (candidate: File | undefined | null) => {
      if (!candidate) return;
      setError(null);
      if (!validateFile(candidate)) return;
      setSourceType("upload");
      setFile(candidate);
      setTitle((current) => current || candidate.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, 110));
      if (videoUrl) URL.revokeObjectURL(videoUrl);
      const objectUrl = URL.createObjectURL(candidate);
      setVideoUrl(objectUrl);
      setMeta(null);
      const video = document.createElement("video");
      video.preload = "metadata";
      video.onloadedmetadata = () => {
        setMeta({
          duration: Number.isFinite(video.duration) ? video.duration : 0,
          width: video.videoWidth,
          height: video.videoHeight,
        });
      };
      video.onerror = () => setMeta({ duration: 0, width: 0, height: 0 });
      video.src = objectUrl;
    },
    [validateFile, videoUrl],
  );

  function togglePlatform(id: string) {
    setPlatforms((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  function uploadFile(projectId: string, selected: File) {
    return new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `/api/projects/${projectId}/video`);
      xhr.setRequestHeader("x-file-name", encodeURIComponent(selected.name));
      xhr.setRequestHeader("content-type", selected.type || "video/mp4");
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          setUploadProgress(Math.round((event.loaded / event.total) * 100));
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          setUploadProgress(100);
          resolve();
          return;
        }
        let message = dict.newProject.uploadFailed;
        try {
          const data = JSON.parse(xhr.responseText) as { error?: string };
          if (data.error) message = data.error;
        } catch {
          // ignore
        }
        reject(new Error(message));
      };
      xhr.onerror = () => reject(new Error(dict.newProject.uploadFailed));
      xhr.send(selected);
    });
  }

  async function start() {
    setError(null);
    if (!title.trim()) {
      setError(locale === "id" ? "Nama proyek wajib diisi." : "Project name is required.");
      return;
    }
    if (sourceType === "upload" && !file) {
      setError(dict.newProject.uploadFirst);
      return;
    }
    if (sourceType === "url" && !sourceUrl.trim()) {
      setError(dict.newProject.urlRequired);
      return;
    }
    if (clipMax <= clipMin) {
      setError(locale === "id" ? "Durasi maksimum harus lebih besar." : "Maximum duration must be larger.");
      return;
    }
    setSubmitting(true);
    let projectId: string | null = null;
    try {
      setPhase("creating");
      const createResponse = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || undefined,
          language,
          subtitleLanguage,
          aspectRatio: aspect,
          clipMinSeconds: clipMin,
          clipMaxSeconds: clipMax,
          clipsRequested: clipCount,
          targetPlatforms: platforms,
          sourceType,
          sourceUrl: sourceType === "url" ? sourceUrl.trim() : undefined,
        }),
      });
      const created = (await createResponse.json()) as { projectId?: string; error?: string };
      if (!createResponse.ok || !created.projectId) {
        throw new Error(created.error || dict.newProject.creationFailed);
      }
      projectId = created.projectId;

      if (sourceType === "upload" && file) {
        setPhase("uploading");
        await uploadFile(projectId, file);
      }

      setPhase("analyzing");
      const analyzeResponse = await fetch(`/api/projects/${projectId}/analyze`, { method: "POST" });
      const analyzed = (await analyzeResponse.json()) as { error?: string; jobId?: string };
      if (!analyzeResponse.ok) {
        toast.error(analyzed.error || dict.common.somethingWrong);
        router.push(`/dashboard/projects/${projectId}`);
        return;
      }
      toast.success(
        locale === "id" ? "Analisis dimulai. Kami akan memberi tahu saat selesai." : "Analysis started. We'll notify you when it finishes.",
      );
      router.push(`/dashboard/projects/${projectId}`);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : dict.common.somethingWrong;
      setError(message);
      toast.error(message);
      if (projectId) {
        router.push(`/dashboard/projects/${projectId}`);
      }
    } finally {
      setSubmitting(false);
      setPhase("idle");
    }
  }

  const uploadPercent = phase === "uploading" ? uploadProgress : 0;

  return (
    <div className="grid gap-6 xl:grid-cols-[1.55fr_1fr]">
      <div className="space-y-5">
        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[14.5px] font-semibold">{dict.newProject.stepUpload}</h2>
            <Badge variant="outline">1 / 3</Badge>
          </div>

          <div className="mt-4 inline-flex rounded-xl border border-border bg-muted/60 p-1 text-[12px]">
            <button
              type="button"
              onClick={() => setSourceType("upload")}
              className={cn(
                "rounded-lg px-3 py-1.5 font-medium transition",
                sourceType === "upload" ? "bg-card shadow-sm" : "text-muted-foreground",
              )}
            >
              {locale === "id" ? "Dari komputer" : "From computer"}
            </button>
            <button
              type="button"
              onClick={() => setSourceType("url")}
              className={cn(
                "rounded-lg px-3 py-1.5 font-medium transition",
                sourceType === "url" ? "bg-card shadow-sm" : "text-muted-foreground",
              )}
            >
              {locale === "id" ? "Tautan video" : "Video link"}
            </button>
          </div>

          {sourceType === "upload" ? (
            <>
              {!file ? (
                <div
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(event) => {
                    event.preventDefault();
                    setDragOver(false);
                    handleFile(event.dataTransfer.files?.[0]);
                  }}
                  onClick={() => inputRef.current?.click()}
                  className={cn(
                    "mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition",
                    dragOver
                      ? "border-primary bg-primary/5"
                      : "border-border bg-surface-1/60 hover:border-primary/40 hover:bg-primary/[0.03]",
                  )}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") inputRef.current?.click();
                  }}
                >
                  <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <UploadCloud className="size-6" />
                  </span>
                  <p className="mt-3 text-[14px] font-semibold">{dict.newProject.dropTitle}</p>
                  <p className="mt-1 text-[12px] text-muted-foreground">{dict.newProject.dropSubtitle}</p>
                  <p className="mt-3 text-[10.5px] uppercase tracking-wider text-muted-foreground/70">
                    {dict.newProject.supported} {maxUploadMb} MB
                  </p>
                  <input
                    ref={inputRef}
                    type="file"
                    accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm,.m4v"
                    className="hidden"
                    onChange={(event) => handleFile(event.target.files?.[0])}
                  />
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  <div className="relative overflow-hidden rounded-xl border border-border bg-black">
                    {videoUrl ? (
                      <video src={videoUrl} controls className="max-h-[320px] w-full object-contain" />
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-border bg-surface-1/60 px-3 py-2.5 text-[11.5px]">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <FileVideo className="size-3.5 text-primary" />
                      {file.name}
                    </span>
                    <span className="text-muted-foreground">{formatBytes(file.size)}</span>
                    {meta?.duration ? <span className="text-muted-foreground">{formatDuration(meta.duration)}</span> : null}
                    {meta?.width ? (
                      <span className="text-muted-foreground">
                        {meta.width}×{meta.height}
                      </span>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        setFile(null);
                        setMeta(null);
                        if (videoUrl) URL.revokeObjectURL(videoUrl);
                        setVideoUrl(null);
                      }}
                      className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-destructive hover:underline"
                    >
                      <X className="size-3" /> {dict.newProject.changeFile}
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="mt-4 space-y-2">
              <Field label={locale === "id" ? "Tautan video" : "Video link"}>
                <div className="relative">
                  <LinkIcon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/60" />
                  <Input
                    value={sourceUrl}
                    onChange={(event) => setSourceUrl(event.target.value)}
                    placeholder={dict.newProject.urlPlaceholder}
                    className="pl-10"
                  />
                </div>
              </Field>
              <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" />
                {dict.newProject.urlHint}
              </p>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[14.5px] font-semibold">{dict.newProject.stepSettings}</h2>
            <Badge variant="outline">2 / 3</Badge>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label={dict.newProject.projectName} className="sm:col-span-2">
              <Input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={dict.newProject.projectNamePlaceholder}
                maxLength={120}
              />
            </Field>
            <Field label={dict.newProject.description} className="sm:col-span-2">
              <Textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder={locale === "id" ? "Opsional — catatan internal atau konteks video" : "Optional — internal notes or video context"}
                className="min-h-16"
                maxLength={500}
              />
            </Field>
            <Field label={dict.newProject.videoLanguage}>
              <Select value={language} onChange={(event) => setLanguage(event.target.value)}>
                {LANGUAGES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={dict.newProject.subtitleLanguage}>
              <Select value={subtitleLanguage} onChange={(event) => setSubtitleLanguage(event.target.value)}>
                {LANGUAGES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="mt-5">
            <p className="text-[13px] font-medium">{dict.newProject.aspectRatio}</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {ASPECTS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setAspect(item.value)}
                  className={cn(
                    "flex flex-col items-center gap-2 rounded-xl border p-3 transition",
                    aspect === item.value
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-border hover:border-primary/30",
                  )}
                >
                  <span className="flex h-10 items-center justify-center">
                    <span
                      className={cn(
                        "rounded-[3px] border-2",
                        item.ratio,
                        aspect === item.value ? "border-primary" : "border-muted-foreground/40",
                      )}
                    />
                  </span>
                  <span className="text-[12px] font-semibold">{item.label}</span>
                  <span className="text-[9.5px] text-muted-foreground">{item.hint}</span>
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">{dict.newProject.aspectHint}</p>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Field label={dict.newProject.clipMin}>
              <Input
                type="number"
                min={10}
                max={180}
                value={clipMin}
                onChange={(event) => setClipMin(Number(event.target.value))}
              />
            </Field>
            <Field label={dict.newProject.clipMax}>
              <Input
                type="number"
                min={15}
                max={300}
                value={clipMax}
                onChange={(event) => setClipMax(Number(event.target.value))}
              />
            </Field>
            <Field label={dict.newProject.clipCount}>
              <Input
                type="number"
                min={1}
                max={20}
                value={clipCount}
                onChange={(event) => setClipCount(Number(event.target.value))}
              />
            </Field>
          </div>

          <div className="mt-5">
            <p className="text-[13px] font-medium">{dict.newProject.platforms}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PLATFORMS.map((platform) => {
                const active = platforms.includes(platform.id);
                return (
                  <button
                    key={platform.id}
                    type="button"
                    onClick={() => togglePlatform(platform.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition",
                      active
                        ? "border-primary/30 bg-primary/10 text-primary"
                        : "border-border text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {active ? <Check className="size-3" /> : null}
                    {platform.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      <div className="space-y-4 xl:sticky xl:top-24 xl:self-start">
        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[14.5px] font-semibold">{dict.newProject.stepConfirm}</h2>
            <Badge variant="outline">3 / 3</Badge>
          </div>

          <div className="mt-4 space-y-2.5 text-[12.5px]">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{locale === "id" ? "Sumber" : "Source"}</span>
              <span className="max-w-[60%] truncate font-semibold">
                {sourceType === "upload" ? file?.name ?? "—" : sourceUrl ? new URL(sourceUrl).hostname : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{locale === "id" ? "Durasi video" : "Video duration"}</span>
              <span className="font-semibold tabular-nums">
                {duration ? formatDuration(duration) : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{dict.newProject.clipCount}</span>
              <span className="font-semibold tabular-nums">{clipCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{dict.newProject.clipDuration}</span>
              <span className="font-semibold tabular-nums">{clipMin}–{clipMax} dtk</span>
            </div>
            <div className="flex items-center justify-between border-t border-border pt-2.5">
              <span className="font-medium">{dict.newProject.aspectRatio}</span>
              <span className="text-lg font-extrabold tabular-nums text-primary">{aspect}</span>
            </div>
          </div>

          {duration ? (
            <p className="mt-3 rounded-lg bg-muted/60 px-2.5 py-1.5 text-[10.5px] text-muted-foreground">
              {locale === "id" ? "Durasi terdeteksi" : "Detected duration"}: {formatDuration(duration)}
            </p>
          ) : null}

          <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0" />
            {dict.newProject.confirmDesc}
          </p>

          {error ? (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/8 p-2.5 text-[11.5px] text-destructive">
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          {phase === "uploading" ? (
            <div className="mt-3">
              <div className="mb-1 flex items-center justify-between text-[10.5px] text-muted-foreground">
                <span>{dict.common.uploading}</span>
                <span className="font-semibold tabular-nums">{uploadPercent}%</span>
              </div>
              <Progress value={uploadPercent} />
            </div>
          ) : null}

          {phase === "analyzing" ? (
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-primary/5 px-3 py-2 text-[11.5px] text-primary">
              <Loader2 className="size-3.5 animate-spin" />
              {locale === "id" ? "Memulai analisis AI…" : "Starting AI analysis…"}
            </div>
          ) : null}

          <Button
            onClick={start}
            variant="gradient"
            size="lg"
            className="mt-4 w-full"
            loading={submitting}
            disabled={submitting}
          >
            <Wand2 className="size-4" />
            {dict.newProject.startAnalysis}
          </Button>
        </section>

        {aiDemo ? (
          <div className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] p-4">
            <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-amber-700 dark:text-amber-300">
              <Sparkles className="size-3.5" />
              {dict.dashboard.demoMode}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-amber-700/80 dark:text-amber-200/70">
              {dict.newProject.demoNote}
            </p>
          </div>
        ) : null}

        <div className="rounded-2xl border border-border bg-surface-1/60 p-4">
          <p className="flex items-center gap-1.5 text-[11.5px] font-semibold">
            <Clapperboard className="size-3.5 text-primary" />
            {locale === "id" ? "Yang akan terjadi" : "What happens next"}
          </p>
          <ol className="mt-2 space-y-1.5 text-[11px] text-muted-foreground">
            <li>1. {locale === "id" ? "Video diunggah & diverifikasi" : "Video uploaded & validated"}</li>
            <li>2. {locale === "id" ? "Audio ditranskripsi dengan timestamp" : "Audio transcribed with timestamps"}</li>
            <li>3. {locale === "id" ? "AI memberi skor momen terbaik" : "AI scores the best moments"}</li>
            <li>4. {locale === "id" ? "Anda memilih klip untuk dirender" : "You pick clips to render"}</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
