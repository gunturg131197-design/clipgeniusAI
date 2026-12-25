import { all } from "@/lib/db";
import { getCurrentAuth } from "@/lib/auth/session";
import { subscribeToUser } from "@/lib/jobs/events";
import type { ProcessingJob } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await getCurrentAuth();
  if (!auth) {
    return new Response("Unauthorized", { status: 401 });
  }
  const url = new URL(request.url);
  const projectId = url.searchParams.get("projectId");
  const userId = auth.user.id;

  const encoder = new TextEncoder();
  let heartbeat: ReturnType<typeof setInterval> | null = null;
  let unsubscribe: (() => void) | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          // stream closed
        }
      };

      const initial = projectId
        ? all<ProcessingJob>(
            "SELECT * FROM processing_jobs WHERE user_id = ? AND project_id = ? ORDER BY created_at DESC LIMIT 20",
            userId,
            projectId,
          )
        : all<ProcessingJob>(
            "SELECT * FROM processing_jobs WHERE user_id = ? ORDER BY created_at DESC LIMIT 20",
            userId,
          );
      send("snapshot", { jobs: initial });

      unsubscribe = subscribeToUser(userId, (event) => {
        const job = (event as { job?: { projectId?: string | null } }).job;
        if (projectId && job?.projectId !== projectId) return;
        send("job", event);
      });

      heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: ping\n\n`));
        } catch {
          // ignore
        }
      }, 20_000);

      request.signal.addEventListener("abort", () => {
        try {
          controller.close();
        } catch {
          // already closed
        }
      });
    },
    cancel() {
      if (heartbeat) clearInterval(heartbeat);
      unsubscribe?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
