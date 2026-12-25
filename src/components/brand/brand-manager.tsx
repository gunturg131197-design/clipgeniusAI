"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ImagePlus, Palette, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Field, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SUBTITLE_PRESETS } from "@/lib/media/subtitles";
import { cn } from "@/lib/utils";

export interface BrandTemplateView {
  id: string;
  name: string;
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  fontFamily: string;
  subtitlePreset: string;
  brandVoiceSample: string | null;
  isDefault: boolean;
}

const FONTS = ["Arial", "Arial Black", "Verdana", "Trebuchet MS", "Segoe UI", "Georgia", "Impact", "Courier New"];

const PRESET_LABEL_EN: Record<string, string> = {
  modern: "Modern",
  bold: "Bold",
  minimal: "Minimal",
  pop: "Pop",
  kotak: "Box",
  kreator: "Creator",
};

export function BrandManager({ templates }: { templates: BrandTemplateView[] }) {
  const { dict, locale } = useI18n();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState<BrandTemplateView | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BrandTemplateView | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    name: "",
    primaryColor: "#7C3AED",
    secondaryColor: "#4F46E5",
    accentColor: "#2563EB",
    fontFamily: "Arial",
    subtitlePreset: "modern",
    brandVoiceSample: "",
    isDefault: templates.length === 0,
  });

  function openNew() {
    setEditing(null);
    setForm({
      name: "",
      primaryColor: "#7C3AED",
      secondaryColor: "#4F46E5",
      accentColor: "#2563EB",
      fontFamily: "Arial",
      subtitlePreset: "modern",
      brandVoiceSample: "",
      isDefault: templates.length === 0,
    });
    setDialogOpen(true);
  }

  function openEdit(template: BrandTemplateView) {
    setEditing(template);
    setForm({
      name: template.name,
      primaryColor: template.primaryColor,
      secondaryColor: template.secondaryColor,
      accentColor: template.accentColor,
      fontFamily: template.fontFamily,
      subtitlePreset: template.subtitlePreset,
      brandVoiceSample: template.brandVoiceSample ?? "",
      isDefault: template.isDefault,
    });
    setDialogOpen(true);
  }

  async function save() {
    if (form.name.trim().length < 2) {
      toast.error(locale === "id" ? "Nama template minimal 2 karakter." : "Template name must be at least 2 characters.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch(editing ? `/api/brand/${editing.id}` : "/api/brand", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await response.json()) as { error?: string; id?: string };
      if (!response.ok) throw new Error(data.error || dict.common.somethingWrong);
      toast.success(dict.brand.saved);
      setDialogOpen(false);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : dict.common.somethingWrong);
    } finally {
      setLoading(false);
    }
  }

  async function setDefault(template: BrandTemplateView) {
    try {
      const response = await fetch(`/api/brand/${template.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isDefault: true }),
      });
      if (!response.ok) throw new Error();
      router.refresh();
    } catch {
      toast.error(dict.common.somethingWrong);
    }
  }

  async function remove() {
    if (!deleteTarget) return;
    setLoading(true);
    try {
      const response = await fetch(`/api/brand/${deleteTarget.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error();
      toast.success(dict.common.saved);
      setDeleteTarget(null);
      router.refresh();
    } catch {
      toast.error(dict.common.somethingWrong);
    } finally {
      setLoading(false);
    }
  }

  async function uploadLogo(templateId: string, file: File) {
    setUploading(true);
    try {
      const response = await fetch(`/api/brand/${templateId}/logo`, {
        method: "POST",
        headers: { "content-type": file.type },
        body: file,
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || dict.common.somethingWrong);
      toast.success(dict.brand.saved);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : dict.common.somethingWrong);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <div className="mb-5 flex justify-end">
        <Button variant="gradient" size="sm" onClick={openNew}>
          <Plus className="size-4" /> {dict.brand.newTemplate}
        </Button>
      </div>

      {templates.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface-1/50 p-12 text-center">
          <Palette className="mx-auto size-7 text-primary" />
          <p className="mt-2 text-sm font-semibold">{dict.brand.empty}</p>
          <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">{dict.brand.emptyDesc}</p>
          <Button variant="gradient" size="sm" className="mt-4" onClick={openNew}>
            <Plus className="size-4" /> {dict.brand.newTemplate}
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {templates.map((template) => (
            <div key={template.id} className="overflow-hidden rounded-2xl border border-border bg-card">
              <div
                className="relative flex h-28 items-center justify-center"
                style={{
                  background: `linear-gradient(120deg, ${template.primaryColor}, ${template.secondaryColor} 55%, ${template.accentColor})`,
                }}
              >
                <div className="absolute inset-0 bg-dots opacity-20" />
                {template.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={template.logoUrl} alt={template.name} className="max-h-14 max-w-[55%] object-contain drop-shadow" />
                ) : (
                  <span className="text-2xl font-extrabold text-white/90">{template.name.slice(0, 2).toUpperCase()}</span>
                )}
                {template.isDefault ? (
                  <Badge className="absolute left-2.5 top-2.5 border-white/25 bg-white/20 text-white backdrop-blur">
                    <Star className="size-2.5 fill-current" /> {dict.brand.default}
                  </Badge>
                ) : null}
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-[13.5px] font-semibold">{template.name}</h3>
                    <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                      {template.fontFamily} ·{" "}
                      {locale === "id" ? SUBTITLE_PRESETS[template.subtitlePreset]?.label ?? template.subtitlePreset : PRESET_LABEL_EN[template.subtitlePreset] ?? template.subtitlePreset}
                    </p>
                  </div>
                  <div className="flex gap-0.5">
                    <Button variant="ghost" size="icon-sm" onClick={() => openEdit(template)} aria-label={dict.common.edit}>
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon-sm" onClick={() => setDeleteTarget(template)} aria-label={dict.common.delete}>
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center gap-1.5">
                  {[template.primaryColor, template.secondaryColor, template.accentColor].map((color) => (
                    <span key={color} className="size-5 rounded-md border border-black/10" style={{ backgroundColor: color }} />
                  ))}
                  {!template.isDefault ? (
                    <button
                      type="button"
                      onClick={() => setDefault(template)}
                      className="ml-auto text-[10px] font-semibold text-primary hover:underline"
                    >
                      {dict.brand.setDefault}
                    </button>
                  ) : (
                    <span className="ml-auto inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-500">
                      <Check className="size-3" /> Default
                    </span>
                  )}
                </div>

                {template.brandVoiceSample ? (
                  <p className="mt-2.5 line-clamp-2 rounded-lg bg-muted/50 px-2 py-1.5 text-[10px] italic text-muted-foreground">
                    “{template.brandVoiceSample}”
                  </p>
                ) : null}

                <label className="mt-2.5 flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-border py-1.5 text-[10.5px] font-medium text-muted-foreground transition hover:border-primary/40 hover:text-primary">
                  <ImagePlus className="size-3" />
                  {template.logoUrl ? (locale === "id" ? "Ganti logo" : "Change logo") : dict.brand.uploadLogo}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) void uploadLogo(template.id, file);
                      event.target.value = "";
                    }}
                  />
                </label>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing ? dict.common.edit : dict.brand.newTemplate}</DialogTitle>
            <DialogDescription>{dict.brand.subtitle}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <Field label={dict.brand.templateName}>
              <Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </Field>

            <div className="grid grid-cols-3 gap-2">
              {[
                { key: "primaryColor" as const, label: dict.brand.primary },
                { key: "secondaryColor" as const, label: dict.brand.secondary },
                { key: "accentColor" as const, label: dict.brand.accent },
              ].map((item) => (
                <div key={item.key}>
                  <p className="mb-1 text-[11px] font-medium">{item.label}</p>
                  <div className="flex items-center gap-1.5 rounded-lg border border-border p-1">
                    <input
                      type="color"
                      value={form[item.key]}
                      onChange={(event) => setForm({ ...form, [item.key]: event.target.value })}
                      className="size-7 cursor-pointer rounded"
                    />
                    <span className="font-mono text-[9.5px] uppercase text-muted-foreground">{form[item.key].replace("#", "")}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label={dict.brand.font}>
                <Select value={form.fontFamily} onChange={(event) => setForm({ ...form, fontFamily: event.target.value })}>
                  {FONTS.map((font) => (
                    <option key={font} value={font}>{font}</option>
                  ))}
                </Select>
              </Field>
              <Field label={dict.brand.subtitlePreset}>
                <Select value={form.subtitlePreset} onChange={(event) => setForm({ ...form, subtitlePreset: event.target.value })}>
                  {Object.entries(SUBTITLE_PRESETS).map(([key, preset]) => (
                    <option key={key} value={key}>
                      {locale === "id" ? preset.label : PRESET_LABEL_EN[key] ?? preset.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <Field label={dict.brand.voice} hint={dict.social.brandVoiceDesc}>
              <Textarea
                value={form.brandVoiceSample}
                onChange={(event) => setForm({ ...form, brandVoiceSample: event.target.value })}
                rows={3}
                placeholder="Contoh: Kami suka bicara langsung, hangat, dan tidak bertele-tele…"
              />
            </Field>

            <label className="flex items-center gap-2 text-[12px]">
              <input
                type="checkbox"
                checked={form.isDefault}
                onChange={(event) => setForm({ ...form, isDefault: event.target.checked })}
                className="size-4 accent-[var(--primary)]"
              />
              {dict.brand.setDefault}
            </label>

            <p className="text-[10.5px] text-muted-foreground">{dict.brand.logoHint}</p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>{dict.common.cancel}</Button>
            <Button variant="gradient" onClick={save} loading={loading}>{dict.common.save}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dict.brand.deleteConfirm}</DialogTitle>
            <DialogDescription>{deleteTarget?.name}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>{dict.common.cancel}</Button>
            <Button variant="destructive" onClick={remove} loading={loading}>{dict.common.delete}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
