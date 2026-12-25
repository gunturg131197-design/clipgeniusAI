"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw, Sparkles, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button, type ButtonProps } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDuration } from "@/lib/utils";

export function AnalyzeButton({
  projectId,
  duration,
  active = false,
  label,
  variant = "gradient",
  size = "sm",
}: {
  projectId: string;
  duration: number;
  active?: boolean;
  label?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
}) {
  const { dict, locale } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  async function run() {
    setLoading(true);
    try {
      const response = await fetch(`/api/projects/${projectId}/analyze`, { method: "POST" });
      const data = (await response.json()) as { error?: string; jobId?: string };
      if (!response.ok) {
        toast.error(data.error || dict.common.somethingWrong);
        return;
      }
      setOpen(false);
      toast.success(locale === "id" ? "Analisis dimulai." : "Analysis started.");
      router.refresh();
    } catch {
      toast.error(dict.common.somethingWrong);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button variant={variant} size={size} onClick={() => setOpen(true)} disabled={active}>
        {active ? (
          <Loader2 className="size-4 animate-spin" />
        ) : label?.toLowerCase().includes("ulang") || label?.toLowerCase().includes("re-") ? (
          <RefreshCw className="size-4" />
        ) : (
          <Wand2 className="size-4" />
        )}
        {label ?? dict.projects.runAnalysis}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dict.newProject.confirmTitle}</DialogTitle>
            <DialogDescription>{dict.newProject.confirmDesc}</DialogDescription>
          </DialogHeader>

          <div className="space-y-2 rounded-xl border border-border bg-surface-1/60 p-3 text-[12.5px]">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{locale === "id" ? "Durasi video" : "Video duration"}</span>
              <span className="font-semibold">{formatDuration(duration)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{locale === "id" ? "Metode transkripsi" : "Transcription"}</span>
              <span className="font-semibold">
                {locale === "id" ? "Whisper / demo AI" : "Whisper / demo AI"}
              </span>
            </div>
          </div>

          <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
            <Sparkles className="mt-0.5 size-3.5 shrink-0 text-primary" />
            {locale === "id"
              ? "AI akan menganalisis seluruh transkrip dan menyimpan rekomendasi momen beserta skor viral."
              : "AI will analyse the full transcript and store moment recommendations with virality scores."}
          </p>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              {dict.common.cancel}
            </Button>
            <Button variant="gradient" onClick={run} loading={loading}>
              <Wand2 className="size-4" />
              {dict.newProject.startAnalysis}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
