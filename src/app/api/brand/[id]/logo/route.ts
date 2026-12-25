import { handleRouteError, jsonError, jsonOk } from "@/lib/api";
import { apiRequireAuth } from "@/lib/auth/guards";
import { getBrandTemplate, updateBrandTemplate } from "@/lib/repos/brand";
import { buildStorageKey, deleteStorage, saveUploadStream } from "@/lib/storage";

export const runtime = "nodejs";

const MAX_LOGO = 2 * 1024 * 1024;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  let key: string | null = null;
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { id } = await params;
    const template = getBrandTemplate(result.auth.user.id, id);
    if (!template) return jsonError("Template tidak ditemukan.", "NOT_FOUND", 404);

    const contentType = (request.headers.get("content-type") || "").toLowerCase();
    if (!["image/png", "image/jpeg", "image/webp"].includes(contentType)) {
      return jsonError("Logo harus berupa PNG, JPG, atau WEBP.", "INVALID_TYPE", 415);
    }
    const length = Number(request.headers.get("content-length") || 0);
    if (length > MAX_LOGO) return jsonError("Logo maksimal 2 MB.", "FILE_TOO_LARGE", 413);
    if (!request.body) return jsonError("Body kosong.", "EMPTY_BODY", 400);

    const ext = contentType.includes("png") ? "png" : contentType.includes("webp") ? "webp" : "jpg";
    key = buildStorageKey("brand", result.auth.user.id, `logo-${id}.${ext}`);
    const bytes = await saveUploadStream(key, request.body, MAX_LOGO);
    if (bytes === 0) {
      await deleteStorage(key);
      return jsonError("File logo kosong.", "INVALID_FILE", 422);
    }
    if (template.logo_path && template.logo_path !== key) await deleteStorage(template.logo_path);
    updateBrandTemplate(result.auth.user.id, id, { logo_path: key });
    return jsonOk({ logoPath: key, url: `/api/media/${key}` });
  } catch (error) {
    if (key) await deleteStorage(key);
    return handleRouteError(error);
  }
}
