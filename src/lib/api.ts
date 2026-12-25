import { ZodError } from "zod";

export function jsonOk<T>(data: T, init?: ResponseInit) {
  return Response.json({ ok: true, ...data }, init);
}

export function jsonError(
  message: string,
  code = "BAD_REQUEST",
  status = 400,
  extra?: Record<string, unknown>,
) {
  return Response.json({ ok: false, error: message, code, ...extra }, { status });
}

export function handleRouteError(error: unknown) {
  if (error instanceof ZodError) {
    const first = error.issues[0];
    return jsonError(first?.message ?? "Data tidak valid.", "VALIDATION_ERROR", 422, {
      issues: error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }
  const message = error instanceof Error ? error.message : "Terjadi kesalahan tak terduga.";
  console.error("[api]", error);
  if (message.includes("UNIQUE constraint failed: users.email")) {
    return jsonError("Email sudah terdaftar.", "EMAIL_TAKEN", 409);
  }
  if (message === "file_too_large") {
    return jsonError("Ukuran file melebihi batas yang diizinkan.", "FILE_TOO_LARGE", 413);
  }
  return jsonError(message, "INTERNAL_ERROR", 500);
}

export function paginationFromRequest(request: Request, defaultLimit = 20) {
  const url = new URL(request.url);
  const page = Math.max(1, Number(url.searchParams.get("page") || 1));
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") || defaultLimit)));
  return { page, limit, offset: (page - 1) * limit };
}

export async function readJson<T = unknown>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new Error("Body JSON tidak valid.");
  }
}

export function clientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}
