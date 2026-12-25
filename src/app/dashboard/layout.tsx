import { requireAuth } from "@/lib/auth/guards";
import { aiMode } from "@/lib/ai";
import { getStorageInfo } from "@/lib/system";
import { DashboardShell } from "@/components/dashboard/shell";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const auth = await requireAuth();
  const mode = aiMode();
  const storage = await getStorageInfo();

  return (
    <DashboardShell
      user={{
        name: auth.profile.full_name || auth.user.email.split("@")[0],
        email: auth.user.email,
        avatarUrl: auth.profile.avatar_url,
      }}
      aiDemo={mode.demo}
      storage={storage}
    >
      {children}
    </DashboardShell>
  );
}
