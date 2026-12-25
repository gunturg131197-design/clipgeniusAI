import type { Metadata, Viewport } from "next";
import "./globals.css";
import { appConfig } from "@/lib/config";
import { getServerI18n } from "@/lib/i18n/server";
import { ThemeProvider, themeScript } from "@/components/providers/theme-provider";
import { I18nProvider } from "@/components/providers/i18n-provider";
import { ToastProvider } from "@/components/providers/toast-provider";

export const metadata: Metadata = {
  metadataBase: new URL(appConfig.siteUrl),
  title: {
    default: `${appConfig.name} — Ubah Video Panjang Menjadi Konten Viral`,
    template: `%s · ${appConfig.name}`,
  },
  description: appConfig.slogan,
  keywords: [
    "AI video",
    "video repurposing",
    "klip pendek",
    "subtitle otomatis",
    "TikTok",
    "YouTube Shorts",
    "Instagram Reels",
    "ClipGenius",
  ],
  openGraph: {
    title: `${appConfig.name} — AI Video Repurposing`,
    description: appConfig.slogan,
    type: "website",
    locale: "id_ID",
  },
  twitter: {
    card: "summary_large_image",
    title: `${appConfig.name} — AI Video Repurposing`,
    description: appConfig.slogan,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#07050d" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, dict } = await getServerI18n();
  return (
    <html lang={locale} suppressHydrationWarning data-scroll-behavior="smooth">
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh antialiased">
        <ThemeProvider>
          <I18nProvider locale={locale} dict={dict}>
            <ToastProvider />
            {children}
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
