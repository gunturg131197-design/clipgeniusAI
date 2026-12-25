"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  FolderKanban,
  HardDrive,
  LayoutDashboard,
  LogOut,
  Menu,
  Palette,
  PlusCircle,
  Scissors,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { LanguageToggle, ThemeToggle } from "@/components/ui/theme-toggle";
import { Avatar } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "@/components/providers/i18n-provider";
import { cn, formatBytes } from "@/lib/utils";

export interface ShellUser {
  name: string;
  email: string;
  avatarUrl: string | null;
}

export interface ShellStorage {
  usedBytes: number;
  diskTotalBytes: number;
  diskFreeBytes: number;
}

export function DashboardShell({
  user,
  aiDemo,
  storage,
  children,
}: {
  user: ShellUser;
  aiDemo: boolean;
  storage: ShellStorage;
  children: React.ReactNode;
}) {
  const { dict } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const nav = [
    { href: "/dashboard", label: dict.nav.dashboard, icon: LayoutDashboard, exact: true },
    { href: "/dashboard/projects", label: dict.nav.projects, icon: FolderKanban },
    { href: "/dashboard/new", label: dict.nav.newVideo, icon: PlusCircle },
    { href: "/dashboard/clips", label: dict.nav.clips, icon: Scissors },
    { href: "/dashboard/social", label: dict.nav.social, icon: Share2 },
  ];
  const workspaceNav = [
    { href: "/dashboard/brand", label: dict.nav.brand, icon: Palette },
    { href: "/dashboard/settings", label: dict.nav.settings, icon: Settings },
  ];

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  const usedRatio = storage.diskTotalBytes
    ? Math.min(100, (storage.usedBytes / storage.diskTotalBytes) * 100)
    : 0;

  async function logout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    router.push("/");
    router.refresh();
  }

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-5">
        <Logo href="/dashboard" />
        <button
          type="button"
          className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted lg:hidden"
          onClick={() => setOpen(false)}
          aria-label={dict.common.close}
        >
          <Menu className="size-4 rotate-90" />
        </button>
      </div>

      <div className="px-3">
        <div className="rounded-xl border border-border bg-card/60 p-3">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
              {dict.nav.workspace}
            </span>
            <Badge variant="violet">
              <ShieldCheck className="size-2.5" />
              {dict.dashboard.personal}
            </Badge>
          </div>
          <div className="mt-2.5 flex items-center gap-2 text-[11px]">
            <HardDrive className="size-3.5 text-primary" />
            <span className="font-semibold">{formatBytes(storage.usedBytes)}</span>
            <span className="text-muted-foreground">
              / {storage.diskTotalBytes ? formatBytes(storage.diskTotalBytes) : "—"}
            </span>
          </div>
          <Progress value={usedRatio} className="mt-2 h-1.5" />
          <p className="mt-1.5 text-[9.5px] text-muted-foreground">
            {dict.dashboard.storageFree}: {formatBytes(storage.diskFreeBytes)}
          </p>
        </div>
      </div>

      <nav className="mt-4 flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        <div className="space-y-0.5">
          {nav.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "group flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors",
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className={cn("size-4", active ? "text-primary" : "text-muted-foreground/70")} />
                {item.label}
                {item.href === "/dashboard/new" ? (
                  <span className="ml-auto rounded-md bg-primary/10 px-1.5 py-0.5 text-[9px] font-bold text-primary">
                    AI
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>

        <div>
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/60">
            {dict.nav.workspace}
          </p>
          <div className="space-y-0.5">
            {workspaceNav.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors",
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <Icon className={cn("size-4", active ? "text-primary" : "text-muted-foreground/70")} />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>
      </nav>

      <div className="border-t border-border p-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex w-full items-center gap-2.5 rounded-xl p-2 text-left transition-colors hover:bg-muted"
            >
              <Avatar name={user.name} email={user.email} src={user.avatarUrl} className="size-8" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-semibold">{user.name || user.email}</p>
                <p className="truncate text-[10.5px] text-muted-foreground">{user.email}</p>
              </div>
              <LogOut className="size-3.5 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <DropdownMenuLabel>{dict.nav.account}</DropdownMenuLabel>
            <DropdownMenuItem asChild>
              <Link href="/dashboard/settings">
                <Settings /> {dict.nav.settings}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={logout} disabled={loggingOut}>
              <LogOut /> {dict.nav.logout}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-surface-1/50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[258px] border-r border-border bg-card/60 backdrop-blur-xl lg:block">
        {sidebar}
      </aside>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[280px] border-r border-border bg-card shadow-2xl animate-fade-up">
            {sidebar}
          </aside>
        </div>
      ) : null}

      <div className="lg:pl-[258px]">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-border bg-background/75 px-4 backdrop-blur-xl sm:px-6">
          <button
            type="button"
            className="rounded-lg p-2 text-muted-foreground hover:bg-muted lg:hidden"
            onClick={() => setOpen(true)}
            aria-label="Menu"
          >
            <Menu className="size-5" />
          </button>

          <div className="hidden items-center gap-2 sm:flex">
            {aiDemo ? (
              <Badge variant="warning" className="gap-1.5">
                <span className="size-1.5 rounded-full bg-amber-500" />
                {dict.dashboard.demoMode}
              </Badge>
            ) : (
              <Badge variant="success" className="gap-1.5">
                <Sparkles className="size-3" />
                {dict.dashboard.aiActive}
              </Badge>
            )}
          </div>

          <div className="ml-auto flex items-center gap-1.5">
            <Link
              href="/dashboard/settings"
              className="hidden items-center gap-1.5 rounded-full border border-border bg-card/70 px-3 py-1.5 text-[11.5px] font-semibold transition hover:border-primary/30 sm:flex"
            >
              <HardDrive className="size-3.5 text-primary" />
              {formatBytes(storage.usedBytes)}
            </Link>
            <LanguageToggle />
            <ThemeToggle />
            <Button asChild size="sm" variant="gradient" className="ml-1 hidden h-9 sm:inline-flex">
              <Link href="/dashboard/new">
                <PlusCircle className="size-4" />
                {dict.nav.newVideo}
              </Link>
            </Button>
            <Button asChild size="icon-sm" variant="gradient" className="sm:hidden">
              <Link href="/dashboard/new" aria-label={dict.nav.newVideo}>
                <PlusCircle className="size-4" />
              </Link>
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
