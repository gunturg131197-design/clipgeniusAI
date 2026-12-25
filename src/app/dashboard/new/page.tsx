import { requireAuth } from "@/lib/auth/guards";
import { appConfig } from "@/lib/config";
import { aiMode } from "@/lib/ai";
import { getServerI18n } from "@/lib/i18n/server";
import { PageHeader } from "@/components/dashboard/ui";
import { NewProjectWizard } from "@/components/projects/new-project-wizard";

export default async function NewProjectPage() {
  const auth = await requireAuth("/dashboard/new");
  const { dict } = await getServerI18n();
  const mode = aiMode();

  return (
    <div>
      <PageHeader title={dict.newProject.title} description={dict.newProject.subtitle} />
      <NewProjectWizard
        maxUploadMb={Math.round(appConfig.limits.maxUploadBytes / 1024 / 1024)}
        aiDemo={mode.demo}
        defaultLocale={auth.profile.locale}
      />
    </div>
  );
}
