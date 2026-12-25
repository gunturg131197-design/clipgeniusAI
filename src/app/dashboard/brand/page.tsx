import { requireAuth } from "@/lib/auth/guards";
import { listBrandTemplates } from "@/lib/repos/brand";
import { getServerI18n } from "@/lib/i18n/server";
import { storageUrl } from "@/lib/storage";
import { PageHeader } from "@/components/dashboard/ui";
import { BrandManager } from "@/components/brand/brand-manager";

export default async function BrandPage() {
  const auth = await requireAuth();
  const { dict } = await getServerI18n();
  const templates = listBrandTemplates(auth.user.id);

  return (
    <div>
      <PageHeader title={dict.brand.title} description={dict.brand.subtitle} />
      <BrandManager
        templates={templates.map((template) => ({
          id: template.id,
          name: template.name,
          logoUrl: storageUrl(template.logo_path),
          primaryColor: template.primary_color,
          secondaryColor: template.secondary_color,
          accentColor: template.accent_color,
          fontFamily: template.font_family,
          subtitlePreset: template.subtitle_preset,
          brandVoiceSample: template.brand_voice_sample,
          isDefault: Boolean(template.is_default),
        }))}
      />
    </div>
  );
}
