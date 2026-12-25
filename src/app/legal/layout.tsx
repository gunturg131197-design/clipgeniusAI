import Link from "next/link";
import { getServerI18n } from "@/lib/i18n/server";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export default async function LegalLayout({ children }: { children: React.ReactNode }) {
  const { locale, dict } = await getServerI18n();
  return (
    <div className="min-h-dvh">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/" className="text-[12px] font-medium text-muted-foreground hover:text-foreground">
              {locale === "id" ? "Kembali ke beranda" : "Back to home"}
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6">
        <div className="prose-custom space-y-6 text-[13.5px] leading-relaxed text-foreground/85 [&_h1]:text-3xl [&_h1]:font-extrabold [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc [&_p]:text-muted-foreground [&_ul]:space-y-1">
          {children}
        </div>
        <p className="mt-10 rounded-xl border border-border bg-surface-1/60 p-4 text-[11px] leading-relaxed text-muted-foreground">
          {locale === "id"
            ? "Dokumen ini adalah kerangka yang disediakan bersama aplikasi dan bukan nasihat hukum. Sesuaikan dengan yurisdiksi dan kebijakan bisnis Anda sebelum produksi."
            : "This document is a template shipped with the app and is not legal advice. Adapt it to your jurisdiction and business before production."}
        </p>
        <footer className="mt-8 flex flex-wrap gap-4 text-[11.5px] text-muted-foreground">
          <Link href="/legal/terms" className="hover:text-foreground">{dict.landing.footer.terms}</Link>
          <Link href="/legal/privacy" className="hover:text-foreground">{dict.landing.footer.privacy}</Link>
          <Link href="/" className="hover:text-foreground">{dict.landing.nav.home}</Link>
        </footer>
      </main>
    </div>
  );
}
