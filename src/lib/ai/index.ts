import { DemoAIProvider } from "@/lib/ai/demo";
import { OpenAIAIProvider } from "@/lib/ai/openai";
import type { AIProvider } from "@/lib/ai/types";
import { isAIConfigured } from "@/lib/config";

let cached: AIProvider | null = null;

/**
 * Returns the active AI provider.
 * When OPENAI_API_KEY is missing the platform runs in clearly-labelled demo
 * mode: transcripts and analysis are synthetic, but the rest of the pipeline
 * (FFmpeg cutting, subtitles, rendering, exports) is fully real.
 */
export function getAIProvider(): AIProvider {
  if (!cached) {
    cached = isAIConfigured ? new OpenAIAIProvider() : new DemoAIProvider();
  }
  return cached;
}

export function aiMode(): { demo: boolean; provider: string; label: string; description: string } {
  const provider = getAIProvider();
  if (provider.demo) {
    return {
      demo: true,
      provider: "demo",
      label: "Mode Demo AI",
      description:
        "OPENAI_API_KEY belum dikonfigurasi. Transkrip dan analisis dibuat sintetis untuk demonstrasi. Pemotongan video, subtitle, dan ekspor tetap diproses secara nyata dengan FFmpeg.",
    };
  }
  return {
    demo: false,
    provider: provider.name,
    label: "AI Aktif",
    description: "Transkripsi Whisper dan analisis konten OpenAI aktif.",
  };
}

export type { AIProvider };
