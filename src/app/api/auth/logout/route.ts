import { handleRouteError, jsonOk } from "@/lib/api";
import { destroyCurrentSession } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function POST() {
  try {
    await destroyCurrentSession();
    return jsonOk({ redirect: "/" });
  } catch (error) {
    return handleRouteError(error);
  }
}
