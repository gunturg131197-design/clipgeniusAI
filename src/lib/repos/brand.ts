import { all, execute, get, newId, nowIso, run } from "@/lib/db";
import type { BrandTemplate, SubtitleSettings } from "@/lib/types";
import { DEFAULT_SUBTITLE_SETTINGS } from "@/lib/media/subtitles";

export function listBrandTemplates(userId: string): BrandTemplate[] {
  return all<BrandTemplate>(
    "SELECT * FROM brand_templates WHERE user_id = ? ORDER BY is_default DESC, created_at DESC",
    userId,
  );
}

export function getBrandTemplate(userId: string, id: string): BrandTemplate | null {
  return get<BrandTemplate>(
    "SELECT * FROM brand_templates WHERE id = ? AND user_id = ?",
    id,
    userId,
  );
}

export function createBrandTemplate(params: {
  userId: string;
  name: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  fontFamily: string;
  subtitlePreset: string;
  subtitleSettings?: Partial<SubtitleSettings>;
  brandVoiceSample?: string;
  logoPath?: string | null;
  introPath?: string | null;
  outroPath?: string | null;
  isDefault?: boolean;
}): string {
  const id = newId("brn");
  const now = nowIso();
  if (params.isDefault) {
    execute("UPDATE brand_templates SET is_default = 0 WHERE user_id = ?", params.userId);
  }
  run(
    `INSERT INTO brand_templates (
      id, user_id, name, logo_path, primary_color, secondary_color, accent_color,
      font_family, subtitle_preset, subtitle_settings, intro_path, outro_path, brand_voice_sample,
      is_default, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    params.userId,
    params.name,
    params.logoPath ?? null,
    params.primaryColor,
    params.secondaryColor,
    params.accentColor,
    params.fontFamily,
    params.subtitlePreset,
    JSON.stringify({ ...DEFAULT_SUBTITLE_SETTINGS, ...(params.subtitleSettings ?? {}) }),
    params.introPath ?? null,
    params.outroPath ?? null,
    params.brandVoiceSample ?? null,
    params.isDefault ? 1 : 0,
    now,
    now,
  );
  return id;
}

export function updateBrandTemplate(
  userId: string,
  id: string,
  patch: Partial<BrandTemplate> & { subtitle_settings?: string },
): void {
  const fields: string[] = [];
  const values: unknown[] = [];
  const allowed = [
    "name",
    "logo_path",
    "primary_color",
    "secondary_color",
    "accent_color",
    "font_family",
    "subtitle_preset",
    "subtitle_settings",
    "intro_path",
    "outro_path",
    "brand_voice_sample",
    "is_default",
  ];
  for (const key of allowed) {
    const value = (patch as Record<string, unknown>)[key];
    if (value !== undefined) {
      fields.push(`${key} = ?`);
      values.push(value);
    }
  }
  if (fields.length === 0) return;
  if (patch.is_default === 1) {
    execute("UPDATE brand_templates SET is_default = 0 WHERE user_id = ?", userId);
  }
  fields.push("updated_at = ?");
  values.push(nowIso(), id, userId);
  execute(
    `UPDATE brand_templates SET ${fields.join(", ")} WHERE id = ? AND user_id = ?`,
    ...values,
  );
}

export function deleteBrandTemplate(userId: string, id: string): void {
  execute("DELETE FROM brand_templates WHERE id = ? AND user_id = ?", id, userId);
}

export function getDefaultBrandTemplate(userId: string): BrandTemplate | null {
  return get<BrandTemplate>(
    "SELECT * FROM brand_templates WHERE user_id = ? AND is_default = 1 ORDER BY created_at DESC LIMIT 1",
    userId,
  );
}
