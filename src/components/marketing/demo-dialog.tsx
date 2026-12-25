"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Play, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useI18n } from "@/components/providers/i18n-provider";

export function DemoDialog({ authenticated = false }: { authenticated?: boolean }) {
  const { dict, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const t = dict.landing.demoDialog;
  const steps = [t.step1, t.step2, t.step3, t.step4, t.step5];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="lg" className="w-full sm:w-auto">
          <Play className="size-4" />
          {dict.landing.hero.demo}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <div className="mb-2 inline-flex w-fit items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
            <ShieldCheck className="size-3" />
            Private demo
          </div>
          <DialogTitle>{t.title}</DialogTitle>
          <DialogDescription>{t.description}</DialogDescription>
        </DialogHeader>
        <ol className="relative space-y-4">
          {steps.map((step, index) => (
            <li key={index} className="flex items-start gap-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-bold text-primary">
                {index + 1}
              </span>
              <div className="pt-1">
                <p className="text-sm font-medium">{step}</p>
                {index === 1 ? (
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {locale === "id"
                      ? "Whisper API (atau mode demo jika belum dikonfigurasi)."
                      : "Whisper API (or labelled demo mode when not configured)."}
                  </p>
                ) : null}
                {index === 3 ? (
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {locale === "id"
                      ? "H.264 MP4, subtitle ASS, rasio 9:16 / 1:1 / 16:9."
                      : "H.264 MP4, ASS subtitles, 9:16 / 1:1 / 16:9."}
                  </p>
                ) : null}
              </div>
              {index === 4 ? <Check className="ml-auto mt-1 size-4 text-emerald-500" /> : null}
            </li>
          ))}
        </ol>
        <div className="mt-5 rounded-xl border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
          {locale === "id"
            ? "Demo interaktif memerlukan login karena data bersifat pribadi milik pemilik aplikasi."
            : "The interactive demo requires a login because the data is private to the app owner."}
        </div>
        <DialogFooter>
          <Button asChild variant="gradient" className="w-full sm:w-auto">
            <Link href={authenticated ? "/dashboard/new" : "/login"}>
              {t.tryNow}
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
