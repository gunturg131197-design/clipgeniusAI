"use client";

import { Languages, Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/providers/theme-provider";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const { dict } = useI18n();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className={cn("rounded-xl", className)} aria-label={dict.common.theme}>
          <Sun className="size-4 dark:hidden" />
          <Moon className="hidden size-4 dark:block" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{dict.common.theme}</DropdownMenuLabel>
        <DropdownMenuItem onClick={() => setTheme("light")}>
          <Sun /> {dict.common.light}
          {theme === "light" ? <span className="ml-auto text-primary">•</span> : null}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("dark")}>
          <Moon /> {dict.common.dark}
          {theme === "dark" ? <span className="ml-auto text-primary">•</span> : null}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("system")}>
          <Monitor /> {dict.common.system}
          {theme === "system" ? <span className="ml-auto text-primary">•</span> : null}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function LanguageToggle({ className }: { className?: string }) {
  const { locale, setLocale, pending } = useI18n();
  return (
    <Button
      variant="ghost"
      size="sm"
      className={cn("gap-1.5 rounded-xl px-2.5 font-semibold uppercase", className)}
      onClick={() => setLocale(locale === "id" ? "en" : "id")}
      aria-label={locale === "id" ? "Switch to English" : "Ganti ke Bahasa Indonesia"}
      disabled={pending}
    >
      <Languages className="size-4" />
      {locale === "id" ? "ID" : "EN"}
    </Button>
  );
}
