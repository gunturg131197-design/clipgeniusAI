import Link from "next/link";
import {
  ArrowRight,
  AudioLines,
  Captions,
  Check,
  Clapperboard,
  Download,
  Layers,
  MousePointerClick,
  PenLine,
  Play,
  Scissors,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TrendingUp,
  Users,
  Wand2,
  Zap,
} from "lucide-react";
import { getCurrentAuth } from "@/lib/auth/session";
import { getServerI18n } from "@/lib/i18n/server";
import { aiMode } from "@/lib/ai";
import { appConfig } from "@/lib/config";
import { SiteHeader } from "@/components/marketing/site-header";
import { HeroPreview } from "@/components/marketing/hero-preview";
import { DemoDialog } from "@/components/marketing/demo-dialog";
import { Accordion } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/brand/logo";

export default async function LandingPage() {
  const { locale, dict } = await getServerI18n();
  const auth = await getCurrentAuth();
  const mode = aiMode();
  const t = dict.landing;

  const featureIcons = [Scissors, Wand2, Captions, TrendingUp, Smartphone, PenLine];
  const stepIcons = [Clapperboard, AudioLines, Sparkles, MousePointerClick, Download];

  const audiences =
    locale === "id"
      ? ["YouTuber", "Podcaster", "Digital marketer", "Agensi", "Pelatih", "UMKM"]
      : ["YouTubers", "Podcasters", "Marketers", "Agencies", "Coaches", "SMBs"];

  return (
    <div className="relative min-h-dvh overflow-x-clip">
      <SiteHeader isAuthenticated={Boolean(auth)} />

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden pb-16 pt-28 sm:pb-24 sm:pt-32 lg:pt-36">
          <div className="pointer-events-none absolute inset-0 -z-10">
            <div className="absolute inset-0 bg-grid mask-radial opacity-[0.35]" />
            <div className="absolute left-1/2 top-0 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(124,58,237,0.22),transparent)] blur-2xl" />
            <div className="absolute -right-32 top-40 size-[420px] rounded-full bg-[radial-gradient(closest-side,rgba(37,99,235,0.18),transparent)] blur-2xl" />
          </div>

          <div className="mx-auto grid w-full max-w-7xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:px-8">
            <div className="animate-fade-up">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/8 px-3 py-1.5 text-[11.5px] font-semibold text-primary">
                <Sparkles className="size-3.5" />
                {t.hero.badge}
              </div>

              <h1 className="mt-5 text-[2.35rem] font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.6rem]">
                {t.hero.title1} <span className="text-gradient">{t.hero.title2}</span>{" "}
                {t.hero.title3}
              </h1>

              <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-muted-foreground sm:text-base">
                {t.hero.description}
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Button asChild variant="gradient" size="lg" className="group h-12">
                  <Link href={auth ? "/dashboard" : "/login"}>
                    <Zap className="size-4" />
                    {t.hero.start}
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </Button>
                <DemoDialog authenticated={Boolean(auth)} />
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="size-3.5 text-emerald-500" />
                  {t.hero.noCard}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="size-3.5 text-primary" />
                  {t.hero.privateData}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="size-3.5 text-blue-500" />
                  {t.hero.secure}
                </span>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">
                  {locale === "id" ? "Dibuat untuk" : "Built for"}
                </span>
                {audiences.map((audience) => (
                  <span
                    key={audience}
                    className="rounded-full border border-border bg-card/70 px-2.5 py-1 text-[11px] font-medium text-muted-foreground"
                  >
                    {audience}
                  </span>
                ))}
              </div>
            </div>

            <div className="relative flex items-center justify-center lg:justify-end">
              <HeroPreview locale={locale} />
            </div>
          </div>
        </section>

        {/* Stats */}
        <section className="border-y border-border/70 bg-surface-1/60">
          <div className="mx-auto grid w-full max-w-7xl grid-cols-2 divide-x divide-border/70 px-4 sm:px-6 lg:grid-cols-4 lg:px-8">
            {[
              { value: "10×", label: t.stats.speed },
              { value: "3", label: t.stats.ratios },
              { value: "6", label: t.stats.styles },
              { value: "9", label: t.stats.captions },
            ].map((stat) => (
              <div key={stat.label} className="px-4 py-6 text-center sm:py-8">
                <p className="text-2xl font-extrabold tracking-tight sm:text-3xl">{stat.value}</p>
                <p className="mt-1 text-[11.5px] leading-snug text-muted-foreground">{stat.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Features */}
        <section id="fitur" className="scroll-mt-24 py-20 sm:py-28">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <Badge variant="outline" className="mb-4">
                <Layers className="size-3" />
                {t.features.badge}
              </Badge>
              <h2 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
                {t.features.title}
              </h2>
              <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
                {t.features.subtitle}
              </p>
            </div>

            <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {t.features.items.map((feature, index) => {
                const Icon = featureIcons[index] ?? Sparkles;
                return (
                  <div
                    key={feature.title}
                    className="group relative overflow-hidden rounded-2xl border border-border bg-card p-6 transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-soft"
                  >
                    <div className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-primary/8 opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100" />
                    <div className="relative flex size-11 items-center justify-center rounded-xl bg-[linear-gradient(135deg,rgba(124,58,237,0.14),rgba(37,99,235,0.1))] text-primary ring-1 ring-primary/10">
                      <Icon className="size-5" />
                    </div>
                    <h3 className="mt-5 text-[15px] font-semibold">{feature.title}</h3>
                    <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
                      {feature.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="cara-kerja" className="scroll-mt-24 border-y border-border/70 bg-surface-1/50 py-20 sm:py-28">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <Badge variant="outline" className="mb-4">
                <MousePointerClick className="size-3" />
                {t.how.badge}
              </Badge>
              <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{t.how.title}</h2>
              <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">{t.how.subtitle}</p>
            </div>

            <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
              {t.how.steps.map((step, index) => {
                const Icon = stepIcons[index] ?? Sparkles;
                return (
                  <div key={step.title} className="relative">
                    {index < t.how.steps.length - 1 ? (
                      <div className="absolute left-[26px] top-12 hidden h-px w-[calc(100%-20px)] bg-gradient-to-r from-primary/30 to-transparent lg:block" />
                    ) : null}
                    <div className="relative flex size-12 items-center justify-center rounded-2xl border border-border bg-card shadow-sm">
                      <Icon className="size-5 text-primary" />
                      <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                        {index + 1}
                      </span>
                    </div>
                    <h3 className="mt-4 text-sm font-semibold">{step.title}</h3>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
                      {step.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Showcase */}
        <section className="py-20 sm:py-28">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="relative overflow-hidden rounded-3xl border border-border bg-[#0a0614] p-6 text-white sm:p-10 lg:p-14">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_20%_0%,rgba(124,58,237,0.35),transparent_65%),radial-gradient(50%_50%_at_90%_80%,rgba(37,99,235,0.25),transparent_70%)]" />
              <div className="pointer-events-none absolute inset-0 bg-dots opacity-[0.12]" />

              <div className="relative grid gap-10 lg:grid-cols-2 lg:gap-16">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-white/80">
                    <AudioLines className="size-3.5" />
                    {t.showcase.badge}
                  </div>
                  <h2 className="mt-5 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
                    {t.showcase.title}
                  </h2>
                  <p className="mt-4 max-w-xl text-[14px] leading-relaxed text-white/60">
                    {t.showcase.description}
                  </p>

                  <ul className="mt-7 grid gap-2.5 sm:grid-cols-2">
                    {t.showcase.points.map((point) => (
                      <li key={point} className="flex items-start gap-2 text-[12.5px] text-white/75">
                        <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-300">
                          <Check className="size-2.5" strokeWidth={3} />
                        </span>
                        {point}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-7 flex flex-wrap items-center gap-2">
                    <span
                      className={
                        mode.demo
                          ? "inline-flex items-center gap-1.5 rounded-full border border-amber-300/25 bg-amber-300/10 px-2.5 py-1 text-[10.5px] font-semibold text-amber-200"
                          : "inline-flex items-center gap-1.5 rounded-full border border-emerald-300/25 bg-emerald-300/10 px-2.5 py-1 text-[10.5px] font-semibold text-emerald-200"
                      }
                    >
                      <span className="size-1.5 rounded-full bg-current" />
                      {mode.demo ? t.showcase.demoBadge : t.showcase.liveBadge}
                    </span>
                    <span className="text-[11px] text-white/40">
                      {locale === "id"
                        ? "Whisper · FFmpeg · Next.js · SQLite/Supabase"
                        : "Whisper · FFmpeg · Next.js · SQLite/Supabase"}
                    </span>
                  </div>
                </div>

                {/* Pipeline mock */}
                <div className="relative">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur">
                    <div className="mb-4 flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                        {locale === "id" ? "Proses pemrosesan" : "Processing pipeline"}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
                        {locale === "id" ? "Real-time" : "Real-time"}
                      </span>
                    </div>

                    <div className="space-y-3">
                      {[
                        { label: locale === "id" ? "Ekstraksi audio" : "Audio extraction", value: 100, time: "18s" },
                        { label: locale === "id" ? "Transkripsi Whisper" : "Whisper transcription", value: 100, time: "1m 42s" },
                        { label: locale === "id" ? "Analisis momen" : "Moment analysis", value: 100, time: "26s" },
                        { label: locale === "id" ? "Render klip 9:16 + subtitle" : "Render 9:16 + subtitles", value: 68, time: "…" },
                      ].map((row) => (
                        <div key={row.label} className="rounded-xl border border-white/8 bg-black/20 p-3">
                          <div className="flex items-center justify-between text-[11.5px]">
                            <span className="flex items-center gap-2 font-medium text-white/80">
                              {row.value === 100 ? (
                                <Check className="size-3.5 text-emerald-400" />
                              ) : (
                                <span className="size-3.5 animate-spin rounded-full border-2 border-white/20 border-t-white/80" />
                              )}
                              {row.label}
                            </span>
                            <span className="tabular-nums text-white/45">{row.time}</span>
                          </div>
                          <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-[linear-gradient(90deg,#a78bfa,#60a5fa)]"
                              style={{ width: `${row.value}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] p-3">
                      <div className="flex items-center gap-2">
                        <div className="flex size-8 items-center justify-center rounded-lg bg-violet-500/20 text-violet-300">
                          <Play className="size-3.5 fill-current" />
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold text-white/85">
                            {locale === "id" ? "3 klip siap diunduh" : "3 clips ready to download"}
                          </p>
                          <p className="text-[10px] text-white/40">MP4 · H.264 · 1080×1920</p>
                        </div>
                      </div>
                      <Download className="size-4 text-white/50" />
                    </div>
                  </div>

                  <div className="absolute -bottom-4 -right-2 rounded-xl border border-white/10 bg-[#150d26] px-3 py-2 shadow-xl">
                    <p className="text-[9px] uppercase tracking-wider text-white/40">
                      {locale === "id" ? "Antrean dengan retry otomatis" : "Queue with automatic retries"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-24 py-20 sm:py-28">
          <div className="mx-auto w-full max-w-4xl px-4 sm:px-6 lg:px-8">
            <div className="mb-10 text-center">
              <Badge variant="outline" className="mb-4">
                {t.faq.badge}
              </Badge>
              <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{t.faq.title}</h2>
            </div>
            <Accordion
              items={t.faq.items.map((item) => ({ question: item.q, answer: item.a }))}
              defaultOpen={0}
            />
          </div>
        </section>

        {/* Final CTA */}
        <section className="pb-20 sm:pb-28">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="relative overflow-hidden rounded-3xl border border-primary/25 bg-[linear-gradient(110deg,rgba(124,58,237,0.16),rgba(37,99,235,0.12))] px-6 py-14 text-center sm:px-12">
              <div className="pointer-events-none absolute inset-0 bg-grid opacity-20 mask-radial" />
              <div className="relative mx-auto max-w-2xl">
                <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{t.finalCta.title}</h2>
                <p className="mx-auto mt-4 max-w-xl text-[14.5px] leading-relaxed text-muted-foreground">
                  {t.finalCta.description}
                </p>
                <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
                  <Button asChild variant="gradient" size="lg" className="group w-full sm:w-auto">
                    <Link href={auth ? "/dashboard" : "/login"}>
                      <Sparkles className="size-4" />
                      {t.finalCta.button}
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </Button>
                  <DemoDialog authenticated={Boolean(auth)} />
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-surface-1/60">
        <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div>
              <Logo />
              <p className="mt-3 max-w-xs text-[12.5px] leading-relaxed text-muted-foreground">
                {t.footer.tagline}
              </p>
              <p className="mt-4 max-w-xs text-[11px] leading-relaxed text-muted-foreground/70">
                {t.footer.disclaimer}
              </p>
            </div>
            <div>
              <h4 className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">
                {t.footer.product}
              </h4>
              <ul className="mt-3 space-y-2 text-[13px]">
                <li><Link href="#fitur" className="text-muted-foreground transition hover:text-foreground">{t.footer.features}</Link></li>
                <li><Link href="#cara-kerja" className="text-muted-foreground transition hover:text-foreground">{t.footer.how}</Link></li>
                <li><Link href="/login" className="text-muted-foreground transition hover:text-foreground">{t.footer.demo}</Link></li>
                <li><Link href={auth ? "/dashboard" : "/login"} className="text-muted-foreground transition hover:text-foreground">{dict.auth.signInLink}</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">
                {t.footer.resources}
              </h4>
              <ul className="mt-3 space-y-2 text-[13px]">
                <li><Link href="/#faq" className="text-muted-foreground transition hover:text-foreground">{dict.landing.nav.faq}</Link></li>
                <li><a href={`mailto:${appConfig.supportEmail}`} className="text-muted-foreground transition hover:text-foreground">Email</a></li>
                <li><Link href="/legal/privacy" className="text-muted-foreground transition hover:text-foreground">{t.footer.privacy}</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">
                {t.footer.legal}
              </h4>
              <ul className="mt-3 space-y-2 text-[13px]">
                <li><Link href="/legal/terms" className="text-muted-foreground transition hover:text-foreground">{t.footer.terms}</Link></li>
                <li><Link href="/legal/privacy" className="text-muted-foreground transition hover:text-foreground">{t.footer.privacy}</Link></li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-border pt-6 text-[11.5px] text-muted-foreground sm:flex-row">
            <p>© {new Date().getFullYear()} ClipGenius AI. {t.footer.copyright}</p>
            <p>{dict.footerNote}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
