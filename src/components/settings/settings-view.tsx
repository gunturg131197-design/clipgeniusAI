"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  Check,
  Cpu,
  HardDrive,
  KeyRound,
  Languages,
  Laptop,
  Mail,
  Moon,
  Monitor,
  Save,
  ShieldCheck,
  Sparkles,
  Sun,
} from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/providers/i18n-provider";
import { useTheme } from "@/components/providers/theme-provider";
import { Button } from "@/components/ui/button";
import { Input, Field } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/empty-state";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/controls";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatBytes, formatDateTime, timeAgo } from "@/lib/utils";
import type { Locale } from "@/lib/types";

export interface SessionView {
  id: string;
  userAgent: string | null;
  ip: string | null;
  createdAt: string;
  lastSeenAt: string;
  current: boolean;
}

export interface SettingsSystem {
  aiConfigured: boolean;
  aiDemo: boolean;
  chatModel: string;
  whisperModel: string;
  ffmpegAvailable: boolean;
  ytdlpAvailable: boolean;
  queueDriver: string;
  queuedJobs: number;
  storage: { usedBytes: number; diskTotalBytes: number; diskFreeBytes: number };
}

export function SettingsView({
  profile,
  email,
  sessions,
  createdAt,
  system,
}: {
  profile: { name: string };
  email: string;
  sessions: SessionView[];
  createdAt: string;
  system: SettingsSystem;
}) {
  const { dict, locale, setLocale, pending } = useI18n();
  const { theme, setTheme } = useTheme();
  const router = useRouter();

  const [name, setName] = useState(profile.name);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);

  const [checkingAI, setCheckingAI] = useState(false);
  const [aiCheck, setAiCheck] = useState<{ ok: boolean; message: string; latencyMs: number | null } | null>(null);

  const usedPercent = system.storage.diskTotalBytes
    ? Math.min(100, (system.storage.usedBytes / system.storage.diskTotalBytes) * 100)
    : 0;

  async function saveProfile() {
    setSavingProfile(true);
    try {
      const response = await fetch("/api/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: name, locale }),
      });
      if (!response.ok) throw new Error();
      toast.success(dict.settings.profileSaved);
      router.refresh();
    } catch {
      toast.error(dict.common.somethingWrong);
    } finally {
      setSavingProfile(false);
    }
  }

  async function changePassword() {
    setSavingPassword(true);
    try {
      const response = await fetch("/api/settings/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await response.json()) as { error?: string; code?: string };
      if (!response.ok) {
        toast.error(data.code === "WRONG_PASSWORD" ? dict.settings.wrongPassword : data.error || dict.common.somethingWrong);
        return;
      }
      toast.success(dict.settings.passwordChanged);
      setCurrentPassword("");
      setNewPassword("");
      router.refresh();
    } catch {
      toast.error(dict.common.somethingWrong);
    } finally {
      setSavingPassword(false);
    }
  }

  async function revoke(sessionId: string) {
    try {
      const response = await fetch(`/api/settings/sessions/${sessionId}`, { method: "DELETE" });
      if (!response.ok) throw new Error();
      router.refresh();
    } catch {
      toast.error(dict.common.somethingWrong);
    }
  }

  async function testAI() {
    setCheckingAI(true);
    setAiCheck(null);
    try {
      const response = await fetch("/api/system/status?check=openai");
      const data = (await response.json()) as {
        aiCheck?: { ok: boolean; message: string; latencyMs: number | null };
        error?: string;
      };
      if (!response.ok || !data.aiCheck) {
        setAiCheck({ ok: false, message: data.error || dict.common.somethingWrong, latencyMs: null });
        return;
      }
      setAiCheck(data.aiCheck);
    } catch {
      setAiCheck({ ok: false, message: dict.common.somethingWrong, latencyMs: null });
    } finally {
      setCheckingAI(false);
    }
  }

  async function deleteAccount() {
    setDeleting(true);
    try {
      const response = await fetch("/api/settings/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: deleteConfirm }),
      });
      const data = (await response.json()) as { deleted?: boolean; redirect?: string; message?: string };
      if (!response.ok || !data.deleted) {
        toast.error(data.message || dict.common.somethingWrong);
        return;
      }
      window.location.href = "/setup";
    } catch {
      toast.error(dict.common.somethingWrong);
    } finally {
      setDeleting(false);
    }
  }

  const deviceLabel = (userAgent: string | null) => {
    if (!userAgent) return "Browser";
    if (/mobile|android|iphone/i.test(userAgent)) return "Mobile browser";
    if (/edg/i.test(userAgent)) return "Microsoft Edge";
    if (/chrome/i.test(userAgent)) return "Google Chrome";
    if (/firefox/i.test(userAgent)) return "Mozilla Firefox";
    if (/safari/i.test(userAgent)) return "Safari";
    return "Browser";
  };

  return (
    <Tabs defaultValue="profile" className="space-y-4">
      <TabsList className="flex w-full overflow-x-auto sm:w-fit">
        <TabsTrigger value="profile">{dict.settings.profile}</TabsTrigger>
        <TabsTrigger value="security">{dict.settings.security}</TabsTrigger>
        <TabsTrigger value="sessions">{dict.settings.sessions}</TabsTrigger>
        <TabsTrigger value="system">{dict.settings.system}</TabsTrigger>
        <TabsTrigger value="preferences">{dict.settings.preferences}</TabsTrigger>
      </TabsList>

      <TabsContent value="profile">
        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <Avatar name={name} email={email} className="size-14 text-sm" />
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[15px] font-semibold">{name || email}</h2>
                <Badge variant="violet">
                  <ShieldCheck className="size-2.5" />
                  {dict.dashboard.personal}
                </Badge>
              </div>
              <p className="mt-0.5 text-[11.5px] text-muted-foreground">{email}</p>
              <p className="text-[10.5px] text-muted-foreground">
                {locale === "id" ? "Dibuat" : "Created"} {formatDateTime(createdAt, locale === "id" ? "id-ID" : "en-US")}
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label={dict.settings.fullName}>
              <Input value={name} onChange={(event) => setName(event.target.value)} />
            </Field>
            <Field label={dict.common.email} hint={locale === "id" ? "Email login tidak dapat diubah dari UI." : "The login email cannot be changed in the UI."}>
              <Input value={email} disabled />
            </Field>
          </div>

          <Button variant="gradient" size="sm" className="mt-4" onClick={saveProfile} loading={savingProfile}>
            <Save className="size-3.5" /> {dict.settings.saveProfile}
          </Button>
        </section>
      </TabsContent>

      <TabsContent value="security">
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="flex items-center gap-1.5 text-[14px] font-semibold">
            <KeyRound className="size-4 text-primary" />
            {dict.settings.changePassword}
          </h2>
          <div className="mt-4 grid gap-3 sm:max-w-md">
            <Field label={dict.settings.currentPassword}>
              <Input
                type="password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                autoComplete="current-password"
              />
            </Field>
            <Field label={dict.settings.newPassword} hint={locale === "id" ? "Minimal 8 karakter, huruf dan angka." : "At least 8 characters with letters and numbers."}>
              <Input
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                autoComplete="new-password"
              />
            </Field>
            <Button
              variant="gradient"
              size="sm"
              className="w-fit"
              onClick={changePassword}
              loading={savingPassword}
              disabled={!currentPassword || newPassword.length < 8}
            >
              {dict.settings.changePassword}
            </Button>
          </div>

          <div className="mt-6 flex items-start gap-2 rounded-xl border border-border bg-surface-1/60 p-3 text-[11px] text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-emerald-500" />
            {dict.auth.secureSession} ·{" "}
            {locale === "id"
              ? "Sesi lain dicabut otomatis setelah kata sandi diubah."
              : "Other sessions are revoked after a password change."}
          </div>
        </section>
      </TabsContent>

      <TabsContent value="sessions">
        <section className="rounded-2xl border border-border bg-card">
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-[14px] font-semibold">{dict.settings.sessions}</h2>
          </div>
          <div className="divide-y divide-border/70">
            {sessions.map((session) => (
              <div key={session.id} className="flex items-center gap-3 px-5 py-3.5">
                <span className="flex size-9 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <Laptop className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-[12px] font-medium">
                    {deviceLabel(session.userAgent)}
                    {session.current ? <Badge variant="success">{dict.settings.currentSession}</Badge> : null}
                  </p>
                  <p className="truncate text-[10px] text-muted-foreground">
                    {session.ip || "—"} · {timeAgo(session.lastSeenAt, locale)}
                  </p>
                </div>
                {!session.current ? (
                  <Button variant="outline" size="sm" className="h-8" onClick={() => revoke(session.id)}>
                    {dict.settings.revoke}
                  </Button>
                ) : null}
              </div>
            ))}
            {sessions.length === 0 ? (
              <p className="px-5 py-8 text-center text-[12px] text-muted-foreground">{dict.settings.noSessions}</p>
            ) : null}
          </div>
        </section>
      </TabsContent>

      <TabsContent value="system" className="space-y-4">
        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-1.5 text-[14px] font-semibold">
                <Sparkles className="size-4 text-primary" />
                {dict.settings.aiIntegration}
              </h2>
              <p className="mt-1 max-w-xl text-[11.5px] leading-relaxed text-muted-foreground">
                {locale === "id"
                  ? "API key dibaca hanya di server. Penggunaan API eksternal tetap ditagih oleh penyedia sesuai tarif mereka; aplikasi ini tidak memakai kredit internal."
                  : "API keys are read server-side only. External API usage is billed by the provider at their rates; this app has no internal credits."}
              </p>
            </div>
            <Badge variant={system.aiConfigured ? "success" : "warning"}>
              {system.aiConfigured ? "OpenAI dikonfigurasi" : "Mode demo AI"}
            </Badge>
          </div>

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            <div className="rounded-xl bg-surface-1/70 p-3">
              <p className="text-[9.5px] uppercase tracking-wider text-muted-foreground">Chat model</p>
              <p className="mt-0.5 text-[12.5px] font-semibold">{system.chatModel}</p>
            </div>
            <div className="rounded-xl bg-surface-1/70 p-3">
              <p className="text-[9.5px] uppercase tracking-wider text-muted-foreground">Whisper model</p>
              <p className="mt-0.5 text-[12.5px] font-semibold">{system.whisperModel}</p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={testAI} loading={checkingAI}>
              <Activity className="size-3.5" />
              {locale === "id" ? "Tes koneksi AI" : "Test AI connection"}
            </Button>
            {aiCheck ? (
              <span
                className={
                  aiCheck.ok
                    ? "inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400"
                    : "inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-600 dark:text-amber-400"
                }
              >
                {aiCheck.ok ? <Check className="size-3.5" /> : <AlertTriangle className="size-3.5" />}
                {aiCheck.message}
              </span>
            ) : null}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-[14px] font-semibold">{dict.settings.serviceStatus}</h2>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {[
              { label: "FFmpeg", value: system.ffmpegAvailable ? "Aktif" : "Tidak tersedia", ok: system.ffmpegAvailable, icon: Cpu },
              {
                label: "yt-dlp (tautan platform)",
                value: system.ytdlpAvailable ? "Aktif" : "Tidak terpasang",
                ok: system.ytdlpAvailable,
                icon: Cpu,
              },
              {
                label: locale === "id" ? "Antrean pekerjaan" : "Job queue",
                value: `${system.queuedJobs} · ${system.queueDriver}`,
                ok: true,
                icon: Activity,
              },
              {
                label: locale === "id" ? "Media tersimpan" : "Stored media",
                value: formatBytes(system.storage.usedBytes),
                ok: true,
                icon: HardDrive,
              },
              {
                label: locale === "id" ? "Ruang disk tersedia" : "Disk free",
                value: formatBytes(system.storage.diskFreeBytes),
                ok: true,
                icon: HardDrive,
              },
            ].map((row) => {
              const Icon = row.icon;
              return (
                <div key={row.label} className="flex items-center gap-2.5 rounded-xl bg-surface-1/70 p-3">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <Icon className="size-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[9.5px] uppercase tracking-wider text-muted-foreground">{row.label}</p>
                    <p className="truncate text-[12px] font-semibold">{row.value}</p>
                  </div>
                  <span className={row.ok ? "size-2 rounded-full bg-emerald-500" : "size-2 rounded-full bg-amber-500"} />
                </div>
              );
            })}
          </div>
          <div className="mt-4">
            <div className="flex items-center justify-between text-[10.5px] text-muted-foreground">
              <span>{locale === "id" ? "Penggunaan disk" : "Disk usage"}</span>
              <span>{usedPercent.toFixed(1)}%</span>
            </div>
            <Progress value={usedPercent} className="mt-1.5" />
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface-1/50 p-4 text-[11px] leading-relaxed text-muted-foreground">
          {locale === "id" ? (
            <>
              Atur <code className="rounded bg-muted px-1">OPENAI_API_KEY</code> di file{" "}
              <code className="rounded bg-muted px-1">.env.local</code> untuk mengaktifkan Whisper dan analisis
              nyata. Tanpa kunci, aplikasi berjalan dalam mode demo AI yang ditandai jelas; pemotongan video dan
              subtitle tetap diproses secara nyata oleh FFmpeg.
            </>
          ) : (
            <>
              Set <code className="rounded bg-muted px-1">OPENAI_API_KEY</code> in{" "}
              <code className="rounded bg-muted px-1">.env.local</code> to enable Whisper and real analysis.
              Without a key the app runs in clearly-labelled demo AI mode; video cutting and subtitles are still
              processed by FFmpeg.
            </>
          )}
        </section>
      </TabsContent>

      <TabsContent value="preferences" className="space-y-4">
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="flex items-center gap-1.5 text-[14px] font-semibold">
            <Languages className="size-4 text-primary" />
            {dict.common.language}
          </h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {[
              { value: "id" as Locale, label: "Bahasa Indonesia", hint: "Bahasa utama" },
              { value: "en" as Locale, label: "English", hint: "Additional language" },
            ].map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setLocale(item.value)}
                disabled={pending}
                className={
                  locale === item.value
                    ? "flex items-center justify-between rounded-xl border border-primary bg-primary/5 px-3 py-2.5 text-left"
                    : "flex items-center justify-between rounded-xl border border-border px-3 py-2.5 text-left hover:border-primary/30"
                }
              >
                <div>
                  <p className="text-[12.5px] font-semibold">{item.label}</p>
                  <p className="text-[10px] text-muted-foreground">{item.hint}</p>
                </div>
                {locale === item.value ? <Check className="size-4 text-primary" /> : null}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[10.5px] text-muted-foreground">{dict.settings.languageHint}</p>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-[14px] font-semibold">{dict.common.theme}</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {[
              { value: "light" as const, label: dict.common.light, icon: Sun },
              { value: "dark" as const, label: dict.common.dark, icon: Moon },
              { value: "system" as const, label: dict.common.system, icon: Monitor },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setTheme(item.value)}
                  className={
                    theme === item.value
                      ? "inline-flex items-center gap-2 rounded-xl border border-primary bg-primary/5 px-3 py-2 text-[12px] font-medium text-primary"
                      : "inline-flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-[12px] font-medium text-muted-foreground hover:text-foreground"
                  }
                >
                  <Icon className="size-3.5" /> {item.label}
                </button>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-destructive/25 bg-destructive/[0.03] p-5">
          <h2 className="flex items-center gap-1.5 text-[14px] font-semibold text-destructive">
            <AlertTriangle className="size-4" />
            {dict.settings.dangerZone}
          </h2>
          <p className="mt-1 max-w-xl text-[11.5px] leading-relaxed text-muted-foreground">
            {locale === "id"
              ? "Menghapus akun akan menghapus seluruh proyek, klip, transkrip, dan file media. Aplikasi kembali ke halaman setup."
              : "Deleting the account removes every project, clip, transcript and media file. The app returns to setup."}
          </p>
          <Button variant="destructive" size="sm" className="mt-3" onClick={() => setDeleteOpen(true)}>
            {dict.settings.deleteAccount}
          </Button>
        </section>
      </TabsContent>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dict.settings.deleteAccount}</DialogTitle>
            <DialogDescription>{dict.settings.deleteAccountDesc}</DialogDescription>
          </DialogHeader>
          <Field label={dict.settings.deleteAccountConfirm}>
            <Input value={deleteConfirm} onChange={(event) => setDeleteConfirm(event.target.value)} placeholder="HAPUS" />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>{dict.common.cancel}</Button>
            <Button
              variant="destructive"
              onClick={deleteAccount}
              loading={deleting}
              disabled={deleteConfirm !== "HAPUS" && deleteConfirm !== "DELETE"}
            >
              {dict.common.delete}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Tabs>
  );
}
