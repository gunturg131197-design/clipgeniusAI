"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck, Sparkles, User } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input, Field } from "@/components/ui/input";

function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/8 p-3 text-[12.5px] text-destructive">
      <AlertCircle className="mt-0.5 size-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function PasswordField({
  value,
  onChange,
  label,
  autoComplete,
  id,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  autoComplete?: string;
  id: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <Field label={label} htmlFor={id}>
      <div className="relative">
        <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/60" />
        <Input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="••••••••"
          autoComplete={autoComplete}
          className="pl-10 pr-10"
          required
        />
        <button
          type="button"
          onClick={() => setShow((state) => !state)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition hover:text-foreground"
          aria-label={show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
        >
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
    </Field>
  );
}

function safeNext(value: string | null): string {
  if (!value) return "/dashboard";
  if (!value.startsWith("/") || value.startsWith("//")) return "/dashboard";
  return value;
}

async function submitJson(url: string, body: unknown) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: response.ok, status: response.status, data };
}

export function LoginForm() {
  const { dict, locale } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const next = safeNext(params.get("next"));

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { ok, data } = await submitJson("/api/auth/login", { email, password });
      if (!ok) {
        setError(data.code === "INVALID_CREDENTIALS" ? dict.auth.genericError : String(data.error || dict.common.somethingWrong));
        return;
      }
      router.push(next);
      router.refresh();
    } catch {
      setError(dict.common.somethingWrong);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/8 px-2.5 py-1 text-[10.5px] font-semibold text-primary">
        <ShieldCheck className="size-3" />
        {dict.auth.privateWorkspace}
      </div>
      <h1 className="text-[26px] font-extrabold tracking-tight">{dict.auth.loginTitle}</h1>
      <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground">{dict.auth.loginSubtitle}</p>

      <form onSubmit={onSubmit} className="mt-7 space-y-4">
        <ErrorBox message={error} />
        <Field label={dict.auth.emailLabel} htmlFor="email">
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/60" />
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="nama@email.com"
              autoComplete="email"
              className="pl-10"
              required
            />
          </div>
        </Field>
        <PasswordField
          id="password"
          value={password}
          onChange={setPassword}
          label={dict.auth.passwordLabel}
          autoComplete="current-password"
        />
        <Button type="submit" variant="gradient" size="lg" className="w-full" loading={loading}>
          {dict.auth.loginButton}
          {!loading ? <ArrowRight className="size-4" /> : null}
        </Button>
      </form>

      <p className="mt-5 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-emerald-500" />
        {locale === "id"
          ? "Aplikasi ini hanya dapat diakses oleh pemilik. Tidak ada registrasi publik."
          : "This app is accessible to its owner only. There is no public sign-up."}
      </p>
    </div>
  );
}

export function SetupForm() {
  const { dict, locale } = useI18n();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError(locale === "id" ? "Konfirmasi kata sandi tidak cocok." : "Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const { ok, data } = await submitJson("/api/setup", { name, email, password });
      if (!ok) {
        setError(String(data.error || dict.common.somethingWrong));
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError(dict.common.somethingWrong);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/8 px-2.5 py-1 text-[10.5px] font-semibold text-primary">
        <Sparkles className="size-3" />
        {dict.auth.setupBadge}
      </div>
      <h1 className="text-[26px] font-extrabold tracking-tight">{dict.auth.setupTitle}</h1>
      <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground">{dict.auth.setupSubtitle}</p>

      <form onSubmit={onSubmit} className="mt-7 space-y-4">
        <ErrorBox message={error} />
        <Field label={dict.auth.nameLabel} htmlFor="name">
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/60" />
            <Input
              id="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={locale === "id" ? "Nama Anda" : "Your name"}
              autoComplete="name"
              className="pl-10"
              required
            />
          </div>
        </Field>
        <Field label={dict.auth.emailLabel} htmlFor="email">
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/60" />
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="nama@email.com"
              autoComplete="email"
              className="pl-10"
              required
            />
          </div>
        </Field>
        <PasswordField
          id="setup-password"
          value={password}
          onChange={setPassword}
          label={dict.auth.passwordLabel}
          autoComplete="new-password"
        />
        <PasswordField
          id="setup-confirm"
          value={confirm}
          onChange={setConfirm}
          label={dict.auth.confirmPassword}
          autoComplete="new-password"
        />
        <Button type="submit" variant="gradient" size="lg" className="w-full" loading={loading}>
          <ShieldCheck className="size-4" />
          {dict.auth.setupButton}
        </Button>
      </form>

      <p className="mt-5 text-[11px] leading-relaxed text-muted-foreground">
        {locale === "id"
          ? "Akun ini dibuat sekali. Setelah itu halaman setup tidak dapat diakses lagi. Simpan kata sandi Anda dengan aman."
          : "This account is created once. Afterwards the setup page is no longer accessible. Store your password safely."}
      </p>
    </div>
  );
}
