import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";
import { apiRequireAuth } from "@/lib/auth/guards";
import { brandTemplateSchema } from "@/lib/validation";
import { deleteBrandTemplate, getBrandTemplate, updateBrandTemplate } from "@/lib/repos/brand";
import { resolveSubtitleSettings } from "@/lib/media/subtitles";
import { deleteStorage } from "@/lib/storage";

export const runtime = "nodejs";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { id } = await params;
    const existing = getBrandTemplate(result.auth.user.id, id);
    if (!existing) return jsonError("Template tidak ditemukan.", "NOT_FOUND", 404);

    const body = await readJson(request);
    const input = brandTemplateSchema.partial().parse(body);
    updateBrandTemplate(result.auth.user.id, id, {
      name: input.name,
      primary_color: input.primaryColor,
      secondary_color: input.secondaryColor,
      accent_color: input.accentColor,
      font_family: input.fontFamily,
      subtitle_preset: input.subtitlePreset,
      brand_voice_sample: input.brandVoiceSample,
      is_default: input.isDefault === undefined ? undefined : input.isDefault ? 1 : 0,
      subtitle_settings: input.subtitlePreset
        ? JSON.stringify(
            resolveSubtitleSettings(input.subtitlePreset, {
              ...(existing.subtitle_settings ? JSON.parse(existing.subtitle_settings) : {}),
              highlightColor: input.primaryColor ?? existing.primary_color,
            }),
          )
        : undefined,
    });
    return jsonOk({ template: getBrandTemplate(result.auth.user.id, id) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { id } = await params;
    const existing = getBrandTemplate(result.auth.user.id, id);
    if (!existing) return jsonError("Template tidak ditemukan.", "NOT_FOUND", 404);
    deleteBrandTemplate(result.auth.user.id, id);
    if (existing.logo_path) await deleteStorage(existing.logo_path);
    return jsonOk({ deleted: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
