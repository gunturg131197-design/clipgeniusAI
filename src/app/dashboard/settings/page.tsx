import { requireAuth } from "@/lib/auth/guards";
import { listSessions } from "@/lib/auth/session";
import { getSystemInfo } from "@/lib/system";
import { getServerI18n } from "@/lib/i18n/server";
import { PageHeader } from "@/components/dashboard/ui";
import { SettingsView } from "@/components/settings/settings-view";

export default async function SettingsPage() {
  const auth = await requireAuth("/dashboard/settings");
  const { dict } = await getServerI18n();
  const sessions = await listSessions(auth.user.id, auth.sessionId);
  const system = await getSystemInfo();

  return (
    <div>
      <PageHeader title={dict.settings.title} description={dict.settings.subtitle} />
      <SettingsView
        profile={{ name: auth.profile.full_name ?? "" }}
        email={auth.user.email}
        createdAt={auth.user.created_at}
        sessions={sessions.map((session) => ({
          id: session.id,
          userAgent: session.user_agent,
          ip: session.ip,
          createdAt: session.created_at,
          lastSeenAt: session.last_seen_at,
          current: session.current,
        }))}
        system={{
          aiConfigured: system.aiConfigured,
          aiDemo: system.ai.demo,
          chatModel: system.chatModel,
          whisperModel: system.whisperModel,
          ffmpegAvailable: system.ffmpegAvailable,
          ytdlpAvailable: system.ytdlpAvailable,
          queueDriver: system.queueDriver,
          queuedJobs: system.queuedJobs,
          storage: system.storage,
        }}
      />
    </div>
  );
}
