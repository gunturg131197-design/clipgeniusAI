"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Clock, Film, Lightbulb, Scissors, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScoreRing, ScoreBar } from "@/components/ui/score-ring";
import { Progress } from "@/components/ui/progress";
import { cn, formatDuration, formatTimecode } from "@/lib/utils";
import type { ScoreBreakdown } from "@/lib/types";

export interface MomentItem {
  id: string;
  title: string;
  start: number;
  end: number;
  duration: number;
  transcript: string;
  category: string;
  hook: string;
  score: number;
  breakdown: ScoreBreakdown;
  reason: string;
  clipId?: string;
  clipStatus?: string;
}

const DIMENSION_LABELS = {
  hook: "Hook",
  retention: "Retensi",
  storytelling: "Storytelling",
  emotion: "Emosi",
  information: "Informasi",
  relevance: "Relevansi",
} as const;

function improvementTips(
  breakdown: ScoreBreakdown,
  locale: "id" | "en",
): string[] {
  const tips: Record<keyof ScoreBreakdown, { id: string; en: string }> = {
    hook: {
      id: "Perkuat 3 detik pertama dengan pertanyaan atau klaim berani.",
      en: "Strengthen the first 3 seconds with a question or bold claim.",
    },
    retention: {
      id: "Buang kalimat pembuka yang lambat dan mulai dari inti.",
      en: "Cut the slow intro and open on the core idea.",
    },
    storytelling: {
      id: "Susun alur konflik → solusi agar cerita terasa utuh.",
      en: "Shape a conflict → resolution arc so the story feels complete.",
    },
    emotion: {
      id: "Tambahkan detail personal atau momen yang mudah dirasakan penonton.",
      en: "Add a personal detail or a moment viewers can feel.",
    },
    information: {
      id: "Sertakan satu insight konkret, angka, atau langkah praktis.",
      en: "Include one concrete insight, number or practical step.",
    },
    relevance: {
      id: "Sebutkan audiens spesifik yang akan terbantu oleh klip ini.",
      en: "Name the specific audience this clip helps.",
    },
  };
  return Object.entries(breakdown)
    .sort((a, b) => a[1] - b[1])
    .slice(0, 2)
    .map(([key]) => tips[key as keyof ScoreBreakdown][locale]);
}

export function MomentList({
  projectId,
  moments,
}: {
  projectId: string;
  moments: MomentItem[];
}) {
  const { dict, locale } = useI18n();
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  const creatable = useMemo(
    () => moments.filter((moment) => !moment.clipId),
    [moments],
  );

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function createClips(ids: string[]) {
    if (ids.length === 0) return;
    setLoading(true);
    try {
      const response = await fetch(`/api/projects/${projectId}/clips`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ momentIds: ids }),
      });
      const data = (await response.json()) as { error?: string; created?: number };
      if (!response.ok) {
        toast.error(data.error || dict.common.somethingWrong);
        return;
      }
      toast.success(
        locale === "id"
          ? `${data.created ?? ids.length} klip dibuat. Render untuk melihat hasilnya.`
          : `${data.created ?? ids.length} clips created. Render to see the result.`,
      );
      setSelected(new Set());
      router.refresh();
    } catch {
      toast.error(dict.common.somethingWrong);
    } finally {
      setLoading(false);
    }
  }

  if (moments.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-surface-1/50 p-8 text-center">
        <Sparkles className="mx-auto size-6 text-primary" />
        <p className="mt-2 text-[13px] font-semibold">{dict.projects.noMoments}</p>
        <p className="mt-1 text-[11.5px] text-muted-foreground">{dict.projects.runAnalysis}</p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12px] text-muted-foreground">
          {locale === "id"
            ? "Pilih momen lalu buat klip. Setiap momen berisi satu ide utuh."
            : "Select moments and create clips. Each moment holds one complete idea."}
        </p>
        <Button
          size="sm"
          variant="gradient"
          disabled={selected.size === 0 || loading}
          onClick={() => createClips(Array.from(selected))}
          loading={loading}
        >
          <Scissors className="size-3.5" />
          {dict.projects.createClips} ({selected.size})
        </Button>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        {moments.map((moment) => {
          const isSelected = selected.has(moment.id);
          const isOpen = expanded === moment.id;
          return (
            <div
              key={moment.id}
              className={cn(
                "relative flex flex-col rounded-2xl border bg-card p-4 transition",
                moment.clipId
                  ? "border-emerald-500/25 bg-emerald-500/[0.03]"
                  : isSelected
                    ? "border-primary/50 shadow-[0_0_0_3px_rgba(124,58,237,0.08)]"
                    : "border-border hover:border-primary/25",
              )}
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => !moment.clipId && toggle(moment.id)}
                  disabled={Boolean(moment.clipId)}
                  aria-label={dict.projects.selected}
                  className={cn(
                    "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border transition",
                    moment.clipId
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : isSelected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input hover:border-primary",
                  )}
                >
                  {moment.clipId || isSelected ? <Check className="size-3" strokeWidth={3} /> : null}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[13.5px] font-semibold leading-snug">{moment.title}</h3>
                    <ScoreRing score={moment.score} size={44} strokeWidth={4} />
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10.5px]">
                    <Badge variant="outline" className="capitalize">{moment.category}</Badge>
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      <Clock className="size-3" />
                      {formatTimecode(moment.start)} → {formatTimecode(moment.end)}
                    </span>
                    <span className="rounded bg-muted px-1.5 py-0.5 font-medium text-muted-foreground">
                      {formatDuration(moment.duration)}
                    </span>
                  </div>
                </div>
              </div>

              {moment.hook ? (
                <div className="mt-3 flex items-start gap-1.5 rounded-lg bg-primary/5 px-2.5 py-2 text-[11.5px] leading-relaxed">
                  <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-primary" />
                  <span className="font-medium italic">“{moment.hook}”</span>
                </div>
              ) : null}

              <p className={cn("mt-2 text-[11.5px] leading-relaxed text-muted-foreground", !isOpen && "line-clamp-2")}>
                {moment.transcript}
              </p>
              {moment.transcript.length > 160 ? (
                <button
                  type="button"
                  onClick={() => setExpanded(isOpen ? null : moment.id)}
                  className="mt-1 w-fit text-[10.5px] font-semibold text-primary hover:underline"
                >
                  {isOpen ? dict.common.close : dict.common.seeMore}
                </button>
              ) : null}

              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 rounded-xl bg-surface-1/70 p-2.5">
                <ScoreBar label={locale === "id" ? "Hook" : "Hook"} value={moment.breakdown.hook} />
                <ScoreBar label={locale === "id" ? "Retensi" : "Retention"} value={moment.breakdown.retention} />
                <ScoreBar label="Storytelling" value={moment.breakdown.storytelling} />
                <ScoreBar label={locale === "id" ? "Emosi" : "Emotion"} value={moment.breakdown.emotion} />
              </div>

              <p className="mt-2 flex items-start gap-1.5 text-[10.5px] leading-relaxed text-muted-foreground">
                <Sparkles className="mt-0.5 size-3 shrink-0 text-primary/70" />
                {moment.reason}
              </p>

              <div className="mt-2 rounded-lg border border-dashed border-primary/20 bg-primary/[0.03] px-2.5 py-2">
                <p className="text-[9.5px] font-semibold uppercase tracking-wider text-primary/80">
                  {locale === "id" ? "Rekomendasi perbaikan" : "Improvement tips"}
                </p>
                <ul className="mt-1 space-y-0.5">
                  {improvementTips(moment.breakdown, locale).map((tip) => (
                    <li key={tip} className="flex items-start gap-1.5 text-[10.5px] leading-relaxed text-muted-foreground">
                      <span className="mt-1 size-1 shrink-0 rounded-full bg-primary/60" />
                      {tip}
                    </li>
                  ))}
                </ul>
                <p className="mt-1 text-[9px] text-muted-foreground/70">
                  {locale === "id"
                    ? `Fokus pada ${DIMENSION_LABELS[Object.entries(moment.breakdown).sort((a, b) => a[1] - b[1])[0][0] as keyof typeof DIMENSION_LABELS]}`
                    : `Focus on ${DIMENSION_LABELS[Object.entries(moment.breakdown).sort((a, b) => a[1] - b[1])[0][0] as keyof typeof DIMENSION_LABELS]}`}
                </p>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5">
                <span className="text-[10px] text-muted-foreground">
                  {locale === "id" ? "Skor viral adalah estimasi AI" : "Virality score is an AI estimate"}
                </span>
                {moment.clipId ? (
                  <Button asChild size="sm" variant="outline" className="h-8">
                    <Link href={`/dashboard/editor/${moment.clipId}`}>
                      <Film className="size-3.5" /> {dict.projects.openClip}
                    </Link>
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="h-8"
                    onClick={() => createClips([moment.id])}
                    disabled={loading}
                  >
                    <Scissors className="size-3.5" /> {dict.projects.createClips}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {selected.size > 0 ? (
        <div className="sticky bottom-4 mt-4 flex items-center justify-between gap-3 rounded-xl border border-primary/30 bg-card/95 p-3 shadow-lg backdrop-blur">
          <span className="text-[12px] font-medium">
            {selected.size} {locale === "id" ? "momen dipilih" : "moments selected"}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
              {dict.common.cancel}
            </Button>
            <Button
              variant="gradient"
              size="sm"
              onClick={() => createClips(Array.from(selected))}
              loading={loading}
            >
              <Scissors className="size-3.5" />
              {dict.projects.createClips}
            </Button>
          </div>
        </div>
      ) : null}

      {creatable.length === 0 && moments.length > 0 ? (
        <p className="mt-3 text-[11.5px] text-muted-foreground">{dict.projects.allClipsCreated}</p>
      ) : null}
    </div>
  );
}
