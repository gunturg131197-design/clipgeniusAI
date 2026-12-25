import { AudioLines, Captions, Play, Sparkles, TrendingUp, Wand2 } from "lucide-react";
import { ScoreRing } from "@/components/ui/score-ring";
import { cn } from "@/lib/utils";

const thumbnails = [
  "from-violet-500/90 via-purple-500/70 to-indigo-600/90",
  "from-blue-500/90 via-cyan-500/60 to-indigo-600/90",
  "from-fuchsia-500/80 via-purple-600/70 to-slate-900/90",
];

export function HeroPreview({ locale }: { locale: "id" | "en" }) {
  const copy =
    locale === "id"
      ? {
          workspace: "Ruang kerja AI",
          analysisDone: "Analisis selesai",
          clipsReady: "klip siap",
          score: "Skor viral",
          subtitle: "Ini bukan soal algoritma. Ini soal perhatian.",
          highlighted: "perhatian",
          render: "Render selesai",
          captions: "Caption siap",
          clip1: "Hooked di 3 detik pertama",
          clip2: "Kesalahan editing terbesar",
          clip3: "Cerita klien yang naik 3x",
          moments: "momen",
          duration: "Durasi",
        }
      : {
          workspace: "AI workspace",
          analysisDone: "Analysis complete",
          clipsReady: "clips ready",
          score: "Virality score",
          subtitle: "It is not about the algorithm. It is about attention.",
          highlighted: "attention",
          render: "Render complete",
          captions: "Captions ready",
          clip1: "Hooked in the first 3 seconds",
          clip2: "The biggest editing mistake",
          clip3: "The client story that tripled",
          moments: "moments",
          duration: "Duration",
        };

  const clips = [
    { title: copy.clip1, time: "00:42", score: 94 },
    { title: copy.clip2, time: "00:58", score: 88 },
    { title: copy.clip3, time: "00:36", score: 82 },
  ];

  return (
    <div className="relative mx-auto w-full max-w-[540px]">
      <div className="absolute -inset-8 -z-10 rounded-[40px] bg-[radial-gradient(60%_60%_at_50%_40%,rgba(124,58,237,0.28),transparent_70%)] blur-2xl" />

      <div className="animate-float">
        <div className="rounded-[26px] border border-border/80 bg-card/80 p-2.5 shadow-glow backdrop-blur-xl">
          <div className="overflow-hidden rounded-[20px] border border-border/70 bg-surface-1">
            <div className="flex items-center gap-2 border-b border-border/70 px-4 py-3">
              <span className="size-2 rounded-full bg-rose-400/70" />
              <span className="size-2 rounded-full bg-amber-400/70" />
              <span className="size-2 rounded-full bg-emerald-400/70" />
              <span className="ml-2 text-[11px] font-medium text-muted-foreground">
                {copy.workspace}
              </span>
              <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[9px] font-bold text-primary">
                <Sparkles className="size-2.5" />
                AI
              </span>
            </div>

            <div className="grid grid-cols-[1fr_1.05fr] gap-3 p-3 sm:gap-4 sm:p-4">
              <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(160deg,#1c1038_0%,#4c1d95_45%,#1e1b4b_100%)]">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.22),transparent_45%)]" />
                <div className="absolute -right-8 top-10 size-28 rounded-full border border-white/15 bg-white/5 blur-[1px]" />
                <div className="absolute -left-6 bottom-16 size-24 rounded-full bg-fuchsia-400/20 blur-xl" />
                <div className="relative flex aspect-[9/16] flex-col justify-between p-2.5">
                  <div className="flex items-start justify-between">
                    <span className="rounded-md bg-black/35 px-1.5 py-0.5 text-[8px] font-semibold text-white/90 backdrop-blur">
                      9:16
                    </span>
                    <span className="flex size-9 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur">
                      <Play className="size-3.5 fill-current" />
                    </span>
                  </div>

                  <div className="space-y-2">
                    <div className="mx-auto flex size-10 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white backdrop-blur">
                      <AudioLines className="size-4" />
                    </div>
                    <p className="text-center text-[11px] font-bold leading-snug text-white drop-shadow">
                      {copy.subtitle.split(copy.highlighted)[0]}
                      <span className="rounded bg-yellow-300/95 px-1 text-[#241505]">
                        {copy.highlighted}
                      </span>
                      {copy.subtitle.split(copy.highlighted)[1]}
                    </p>
                  </div>

                  <div className="flex items-center justify-between rounded-lg bg-black/30 px-2 py-1.5 backdrop-blur">
                    <span className="text-[8px] font-medium text-white/80">{copy.score}</span>
                    <span className="text-[10px] font-bold text-emerald-300">94</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold text-foreground">{copy.analysisDone}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-1.5 py-0.5 text-[8px] font-bold text-emerald-600 dark:text-emerald-400">
                    <span className="size-1 rounded-full bg-emerald-500" />
                    8 {copy.clipsReady}
                  </span>
                </div>

                {clips.map((clip, index) => (
                  <div
                    key={clip.title}
                    className="flex items-center gap-2 rounded-xl border border-border/70 bg-card p-1.5 shadow-sm"
                  >
                    <div
                      className={cn(
                        "relative flex h-11 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br",
                        thumbnails[index],
                      )}
                    >
                      <Play className="size-2.5 fill-white text-white/90" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[9.5px] font-semibold leading-tight">{clip.title}</p>
                      <p className="mt-0.5 text-[8px] text-muted-foreground">{clip.time}</p>
                    </div>
                    <span className="text-[9px] font-bold text-emerald-500">{clip.score}</span>
                  </div>
                ))}

                <div className="mt-auto rounded-xl border border-border/70 bg-card p-2">
                  <div className="flex items-center justify-between text-[8px]">
                    <span className="text-muted-foreground">{copy.render}</span>
                    <span className="font-semibold text-emerald-500">100%</span>
                  </div>
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted">
                    <div className="h-full w-full rounded-full bg-[linear-gradient(90deg,#7c3aed,#2563eb)]" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="absolute -right-4 top-24 hidden rounded-2xl border border-border bg-card/95 p-2.5 shadow-xl backdrop-blur sm:block">
        <div className="flex items-center gap-2">
          <ScoreRing score={94} size={38} strokeWidth={4} />
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
              {copy.score}
            </p>
            <p className="text-[11px] font-bold">94 / 100</p>
          </div>
        </div>
      </div>

      <div className="absolute -left-6 bottom-16 hidden items-center gap-2 rounded-2xl border border-border bg-card/95 px-3 py-2 shadow-xl backdrop-blur sm:flex">
        <span className="flex size-7 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-500">
          <Captions className="size-3.5" />
        </span>
        <div>
          <p className="text-[9px] text-muted-foreground">{copy.captions}</p>
          <p className="text-[10px] font-semibold">IG · TikTok · Shorts</p>
        </div>
      </div>

      <div className="absolute -left-3 top-10 hidden items-center gap-1.5 rounded-full border border-border bg-card/95 px-2.5 py-1 shadow-lg backdrop-blur md:flex">
        <Wand2 className="size-3 text-primary" />
        <span className="text-[9px] font-semibold">8 {copy.moments}</span>
        <TrendingUp className="size-3 text-emerald-500" />
      </div>
    </div>
  );
}
