import fs from "node:fs";
import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";
import { apiRequireAuth } from "@/lib/auth/guards";
import { brandTemplateSchema } from "@/lib/validation";
import { createBrandTemplate, listBrandTemplates } from "@/lib/repos/brand";
import { resolveSubtitleSettings } from "@/lib/media/subtitles";
import { buildStorageKey, resolveStoragePath, storageRoot } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET() {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const templates = listBrandTemplates(result.auth.user.id);
    return jsonOk({
      templates,
      fonts: [
        "Arial",
        "Arial Black",
        "Verdana",
        "Trebuchet MS",
        "Segoe UI",
        "Georgia",
        "Impact",
        "Courier New",
      ],
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const body = await readJson(request);
    const input = brandTemplateSchema.parse(body);
    const id = createBrandTemplate({
      userId: result.auth.user.id,
      name: input.name,
      primaryColor: input.primaryColor,
      secondaryColor: input.secondaryColor,
      accentColor: input.accentColor,
      fontFamily: input.fontFamily,
      subtitlePreset: input.subtitlePreset,
      subtitleSettings: resolveSubtitleSettings(input.subtitlePreset, {
        primaryColor: "#FFFFFF",
        highlightColor: input.primaryColor,
      }),
      brandVoiceSample: input.brandVoiceSample,
      isDefault: input.isDefault ?? false,
    });
    return jsonOk({ id }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
