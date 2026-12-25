"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, ShieldCheck, X } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { LanguageToggle, ThemeToggle } from "@/components/ui/theme-toggle";
import { useI18n } from "@/components/providers/i18n-provider";
import { cn } from "@/lib/utils";

export function SiteHeader({ isAuthenticated = false }: { isAuthenticated?: boolean }) {
  const { dict } = useI18n();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const links = [
    { href: "#fitur", label: dict.landing.nav.features },
    { href: "#cara-kerja", label: dict.landing.nav.how },
    { href: "#faq", label: dict.landing.nav.faq },
  ];
  const entryHref = isAuthenticated ? "/dashboard" : "/login";
  const entryLabel = isAuthenticated ? dict.nav.dashboard : dict.landing.hero.start;

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-40 transition-all duration-300",
        scrolled
          ? "border-b border-border/70 bg-background/80 backdrop-blur-xl"
          : "border-b border-transparent",
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Logo />

        <nav className="hidden items-center gap-1 lg:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-lg px-3.5 py-2 text-[13.5px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <LanguageToggle className="hidden sm:inline-flex" />
          <ThemeToggle />
          <Button asChild variant="ghost" size="sm" className="ml-1 hidden sm:inline-flex">
            <Link href={entryHref}>{dict.auth.signInLink}</Link>
          </Button>
          <Button asChild variant="gradient" size="sm" className="hidden sm:inline-flex">
            <Link href={entryHref}>
              <ShieldCheck className="size-3.5" />
              {entryLabel}
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setOpen((value) => !value)}
            aria-label="Menu"
            aria-expanded={open}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>
        </div>
      </div>

      {open ? (
        <div className="border-t border-border bg-background/95 px-4 pb-5 pt-3 backdrop-blur-xl lg:hidden">
          <nav className="flex flex-col">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={entryHref}>{dict.auth.signInLink}</Link>
            </Button>
            <Button asChild variant="gradient" size="sm">
              <Link href={entryHref}>{entryLabel}</Link>
            </Button>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
            <LanguageToggle />
            <span className="text-xs text-muted-foreground">ClipGenius AI · Personal</span>
          </div>
        </div>
      ) : null}
    </header>
  );
}
