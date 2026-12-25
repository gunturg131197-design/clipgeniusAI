import Link from "next/link";
import { Check, Sparkles } from "lucide-react";
import { getServerI18n } from "@/lib/i18n/server";
import { Logo } from "@/components/brand/logo";
import { LanguageToggle, ThemeToggle } from "@/components/ui/theme-toggle";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const { locale, dict } = await getServerI18n();
  const t = dict.auth;
  const points =
    locale === "id"
      ? [
          "Transkripsi otomatis dengan timestamp",
          "Klip dengan subtitle terbakar siap unggah",
          "Caption, hashtag, dan skor viral dalam satu tempat",
        ]
      : [
          "Automatic transcription with timestamps",
          "Post-ready clips with burned-in subtitles",
          "Captions, hashtags and virality scores in one place",
        ];

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.02fr_0.98fr]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-1">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-10">
          {children}
        </div>

        <p className="mx-auto max-w-md text-center text-[11px] leading-relaxed text-muted-foreground">
          © {new Date().getFullYear()} ClipGenius AI ·{" "}
          <Link href="/legal/terms" className="underline-offset-2 hover:underline">
            {dict.landing.footer.terms}
          </Link>{" "}
          ·{" "}
          <Link href="/legal/privacy" className="underline-offset-2 hover:underline">
            {dict.landing.footer.privacy}
          </Link>
        </p>
      </div>

      <div className="relative hidden overflow-hidden border-l border-border bg-[#080510] lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_60%_20%,rgba(124,58,237,0.35),transparent_65%),radial-gradient(45%_45%_at_20%_85%,rgba(37,99,235,0.28),transparent_70%)]" />
        <div className="pointer-events-none absolute inset-0 bg-dots opacity-[0.14]" />

        <div className="relative flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/40">
          <Sparkles className="size-3.5" />
          AI Video Repurposing
        </div>

        <div className="relative">
          <h2 className="max-w-md text-4xl font-extrabold leading-[1.15] text-white">
            {locale === "id" ? (
              <>
                Satu video panjang.
                <br />
                <span className="text-gradient">Puluhan klip siap posting.</span>
              </>
            ) : (
              <>
                One long video.
                <br />
                <span className="text-gradient">Dozens of ready posts.</span>
              </>
            )}
          </h2>
          <ul className="mt-8 space-y-3.5">
            {points.map((point) => (
              <li key={point} className="flex items-start gap-3 text-[13.5px] text-white/70">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-300">
                  <Check className="size-3" strokeWidth={3} />
                </span>
                {point}
              </li>
            ))}
          </ul>

          <div className="mt-10 max-w-sm rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-white/40">
              <span>{locale === "id" ? "Analisis selesai" : "Analysis complete"}</span>
              <span className="text-emerald-300">100%</span>
            </div>
            <div className="mt-3 space-y-2">
              {[
                { title: locale === "id" ? "Hook 3 detik pertama" : "First 3-second hook", score: 94 },
                { title: locale === "id" ? "Cerita klien yang naik 3×" : "Client story that tripled", score: 88 },
                { title: locale === "id" ? "Kesalahan editing terbesar" : "The biggest editing mistake", score: 82 },
              ].map((item) => (
                <div key={item.title} className="flex items-center gap-3 rounded-xl bg-black/25 p-2.5">
                  <div className="h-9 w-7 rounded-md bg-[linear-gradient(135deg,#8b5cf6,#2563eb)]" />
                  <p className="flex-1 text-[11.5px] font-medium text-white/80">{item.title}</p>
                  <span className="text-[11px] font-bold text-emerald-300">{item.score}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <p className="relative text-[11px] leading-relaxed text-white/35">
          {locale === "id"
            ? "Skor viral adalah estimasi AI, bukan jaminan hasil. Pemrosesan video berjalan di server Anda sendiri."
            : "Virality scores are AI estimates, not a guarantee of results. Video processing runs on your own server."}
        </p>
      </div>
    </div>
  );
}
