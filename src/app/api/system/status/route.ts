import { handleRouteError, jsonOk } from "@/lib/api";
import { apiRequireAuth } from "@/lib/auth/guards";
import { checkOpenAIConnection, getSystemInfo } from "@/lib/system";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const url = new URL(request.url);
    const info = await getSystemInfo();
    if (url.searchParams.get("check") === "openai") {
      const aiCheck = await checkOpenAIConnection();
      return jsonOk({ system: info, aiCheck });
    }
    return jsonOk({ system: info });
  } catch (error) {
    return handleRouteError(error);
  }
}
