import fsp from "node:fs/promises";
import { appConfig } from "@/lib/config";
import { normalizeBreakdown } from "@/lib/media/subtitles";
import type {
  AnalyzeInput,
  AIProvider,
  CaptionInput,
  CaptionResult,
  MomentSuggestion,
  TranscribeInput,
  TranscriptResult,
  TranslateInput,
} from "@/lib/ai/types";
import type { CaptionKind, ScoreBreakdown, TranscriptSegment } from "@/lib/types";
import { clamp, formatDuration } from "@/lib/utils";

const CAPTION_KIND_LABEL: Record<CaptionKind, string> = {
  instagram: "Instagram caption (2-4 short paragraphs + emoji, max 2200 characters)",
  tiktok: "TikTok caption (one punchy line + hashtags)",
  youtube_title: "YouTube Shorts title (max 90 characters, curiosity driven)",
  youtube_description: "YouTube description (2 paragraphs + CTA + hashtags)",
  linkedin: "LinkedIn post (professional, insight driven, line breaks)",
  x_thread: "X/Twitter thread (numbered tweets 1/ 2/ 3/)",
  summary: "Neutral summary of the clip (max 60 words)",
  quote: "One memorable pull quote from the clip",
  hashtags: "A single line of 5-8 relevant hashtags",
};

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export class OpenAIAIProvider implements AIProvider {
  readonly name = "openai" as const;
  readonly demo = false;

  private headers(contentType: "json" | "multipart" = "json") {
    return {
      Authorization: `Bearer ${appConfig.ai.openaiKey}`,
      ...(contentType === "json" ? { "Content-Type": "application/json" } : {}),
    };
  }

  private async chat(messages: ChatMessage[], temperature = 0.7): Promise<string> {
    const response = await fetch(`${appConfig.ai.openaiBaseUrl}/chat/completions`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        model: appConfig.ai.chatModel,
        messages,
        temperature,
        response_format: { type: "json_object" },
      }),
      signal: AbortSignal.timeout(180_000),
    });
    if (!response.ok) {
      const body = await response.text();
      throw new Error(`OpenAI API error (${response.status}): ${body.slice(0, 300)}`);
    }
    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error("OpenAI tidak mengembalikan konten.");
    return content;
  }

  private parseJson<T>(raw: string): T {
    const trimmed = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
    try {
      return JSON.parse(trimmed) as T;
    } catch {
      const first = trimmed.indexOf("{");
      const last = trimmed.lastIndexOf("}");
      if (first >= 0 && last > first) {
        return JSON.parse(trimmed.slice(first, last + 1)) as T;
      }
      throw new Error("Respons AI bukan JSON yang valid.");
    }
  }

  async transcribe(input: TranscribeInput): Promise<TranscriptResult> {
    const allSegments: TranscriptSegment[] = [];
    const allWords: { word: string; start: number; end: number }[] = [];
    let detectedLanguage = input.language || "id";
    let fullText = "";

    const total = input.audioPaths.length || 1;
    for (let index = 0; index < input.audioPaths.length; index += 1) {
      const chunk = input.audioPaths[index];
      input.onProgress?.(
        Math.round((index / total) * 90),
        `Transkripsi bagian ${index + 1} dari ${total}`,
      );
      const buffer = await fsp.readFile(chunk.path);
      const form = new FormData();
      const blob = new Blob([new Uint8Array(buffer)], { type: "audio/mpeg" });
      form.append("file", blob, `audio-${index}.mp3`);
      form.append("model", appConfig.ai.whisperModel);
      form.append("response_format", "verbose_json");
      form.append("timestamp_granularities[]", "segment");
      form.append("timestamp_granularities[]", "word");
      if (input.language && input.language !== "auto") {
        form.append("language", input.language.slice(0, 2));
      }

      const response = await fetch(`${appConfig.ai.openaiBaseUrl}/audio/transcriptions`, {
        method: "POST",
        headers: this.headers("multipart"),
        body: form,
        signal: AbortSignal.timeout(15 * 60 * 1000),
      });
      if (!response.ok) {
        const body = await response.text();
        throw new Error(`Transkripsi gagal (${response.status}): ${body.slice(0, 300)}`);
      }
      const data = (await response.json()) as {
        text?: string;
        language?: string;
        segments?: Array<{ start: number; end: number; text: string }>;
        words?: Array<{ word: string; start: number; end: number }>;
      };
      detectedLanguage = data.language || detectedLanguage;
      fullText = `${fullText} ${(data.text || "").trim()}`.trim();
      const offset = chunk.start;
      for (const segment of data.segments ?? []) {
        const start = segment.start + offset;
        const end = segment.end + offset;
        const words = (data.words ?? [])
          .filter((word) => word.start + offset >= start - 0.01 && word.end + offset <= end + 0.01)
          .map((word) => ({
            word: word.word,
            start: Number((word.start + offset).toFixed(3)),
            end: Number((word.end + offset).toFixed(3)),
          }));
        for (const word of words) allWords.push(word);
        allSegments.push({
          id: allSegments.length,
          start: Number(start.toFixed(3)),
          end: Number(end.toFixed(3)),
          text: segment.text.trim(),
          words: words.length > 0 ? words : undefined,
        });
      }
    }

    // Heuristic speaker segmentation: a clear pause starts a new turn.
    let speakerIndex = 1;
    let previousEnd = 0;
    for (const segment of allSegments) {
      if (segment.start - previousEnd > 0.9) speakerIndex = speakerIndex === 1 ? 2 : 1;
      segment.speaker = `Pembicara ${speakerIndex}`;
      previousEnd = segment.end;
    }
    if (allSegments.length === 0 && fullText) {
      allSegments.push({
        id: 0,
        start: 0,
        end: input.duration,
        text: fullText,
        speaker: "Pembicara 1",
      });
    }

    const talkMap = new Map<string, number>();
    for (const segment of allSegments) {
      const key = segment.speaker || "Pembicara 1";
      talkMap.set(key, (talkMap.get(key) || 0) + (segment.end - segment.start));
    }

    input.onProgress?.(100, "Transkripsi selesai");
    return {
      provider: this.name,
      language: detectedLanguage,
      fullText: fullText || allSegments.map((s) => s.text).join(" "),
      segments: allSegments,
      wordsAvailable: allWords.length > 0,
      speakers: Array.from(talkMap.entries()).map(([label, seconds], i) => ({
        label,
        color: ["#8B5CF6", "#3B82F6", "#22D3EE", "#F59E0B"][i % 4],
        talk_seconds: Math.round(seconds),
      })),
      demo: false,
    };
  }

  private momentPrompt(input: AnalyzeInput, transcriptBlock: string, language: string): ChatMessage[] {
    const isEn = language.toLowerCase().startsWith("en");
    const system = isEn
      ? `You are a senior short-form video editor and virality analyst. You identify self-contained, high-retention moments inside long videos. You always answer with valid JSON only. Never invent timestamps that are outside the supplied transcript.`
      : `Anda adalah editor video short-form senior dan analis potensi viral. Anda menemukan momen utuh yang berpotensi tinggi menahan perhatian di dalam video panjang. Selalu jawab dalam JSON valid saja. Jangan mengarang timestamp di luar transkrip yang diberikan.`;
    const user = isEn
      ? `Video title: ${input.title}
Total duration: ${formatDuration(input.duration)}.
Clip length: between ${input.clipMinSeconds} and ${input.clipMaxSeconds} seconds.
Return the ${input.requested} best moments.

Timestamped transcript:
${transcriptBlock}

Respond with JSON: {"moments":[{"title":"short punchy title","startSeconds":number,"endSeconds":number,"transcriptText":"verbatim excerpt","category":"hook|story|insight|tutorial|emotional|contrarian|actionable|humor","hook":"the exact opening line","viralityScore":0-100,"scoreBreakdown":{"hook":0-100,"retention":0-100,"storytelling":0-100,"emotion":0-100,"information":0-100,"relevance":0-100},"reason":"why this moment works, 1-2 sentences"}]}
Rules: each moment must start and end on transcript boundaries, never exceed the requested duration, must not overlap another moment, and must contain a complete idea. viralityScore is an estimate, not a promise.`
      : `Judul video: ${input.title}
Total durasi: ${formatDuration(input.duration)}.
Durasi klip: antara ${input.clipMinSeconds} dan ${input.clipMaxSeconds} detik.
Kembalikan ${input.requested} momen terbaik.

Transkrip dengan timestamp:
${transcriptBlock}

Jawab dengan JSON: {"moments":[{"title":"judul singkat dan menarik","startSeconds":number,"endSeconds":number,"transcriptText":"kutipan verbatim","category":"hook|story|insight|tutorial|emotional|contrarian|actionable|humor","hook":"kalimat pembuka persis","viralityScore":0-100,"scoreBreakdown":{"hook":0-100,"retention":0-100,"storytelling":0-100,"emotion":0-100,"information":0-100,"relevance":0-100},"reason":"alasan momen ini kuat, 1-2 kalimat"}]}
Aturan: setiap momen harus dimulai dan diakhiri pada batas transkrip, tidak melebihi durasi yang diminta, tidak tumpang tindih, dan berisi satu ide utuh. viralityScore adalah estimasi, bukan jaminan.`;
    return [
      { role: "system", content: system },
      { role: "user", content: user },
    ];
  }

  async analyze(input: AnalyzeInput): Promise<MomentSuggestion[]> {
    const lines: string[] = [];
    for (const segment of input.segments) {
      lines.push(`[${segment.start.toFixed(1)}-${segment.end.toFixed(1)}] ${segment.text}`);
    }
    const full = lines.join("\n");
    const maxChars = 40_000;
    const transcriptBlocks: string[] = [];
    if (full.length <= maxChars) {
      transcriptBlocks.push(full);
    } else {
      let current = "";
      for (const line of lines) {
        if (current.length + line.length > maxChars) {
          transcriptBlocks.push(current);
          current = "";
          if (transcriptBlocks.length >= 6) break;
        }
        current += `${line}\n`;
      }
      if (current && transcriptBlocks.length < 6) transcriptBlocks.push(current);
    }

    const collected: MomentSuggestion[] = [];
    const perBlock = Math.max(2, Math.ceil(input.requested / transcriptBlocks.length) + 1);
    for (const block of transcriptBlocks) {
      const raw = await this.chat(this.momentPrompt(input, block, input.language), 0.4);
      const parsed = this.parseJson<{
        moments?: Array<{
          title?: string;
          startSeconds?: number;
          endSeconds?: number;
          transcriptText?: string;
          category?: string;
          hook?: string;
          viralityScore?: number;
          scoreBreakdown?: Record<string, number>;
          reason?: string;
        }>;
      }>(raw);
      for (const moment of parsed.moments ?? []) {
        const start = Number(moment.startSeconds);
        const end = Number(moment.endSeconds);
        if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
        const boundedStart = clamp(start, 0, Math.max(0, input.duration - 1));
        const boundedEnd = clamp(end, boundedStart + 1, input.duration);
        const duration = boundedEnd - boundedStart;
        if (duration < Math.min(6, input.clipMinSeconds) || duration > input.clipMaxSeconds + 5) continue;
        const breakdown: ScoreBreakdown = normalizeBreakdown(moment.scoreBreakdown);
        const transcriptText =
          moment.transcriptText?.trim() ||
          input.segments
            .filter((s) => s.end > boundedStart && s.start < boundedEnd)
            .map((s) => s.text)
            .join(" ");
        collected.push({
          title: (moment.title || "Momen menarik").slice(0, 120),
          startSeconds: Number(boundedStart.toFixed(2)),
          endSeconds: Number(boundedEnd.toFixed(2)),
          durationSeconds: Number(duration.toFixed(2)),
          transcriptText: transcriptText.slice(0, 4000),
          category: (moment.category || "insight").slice(0, 32),
          hook: (moment.hook || transcriptText.slice(0, 100)).slice(0, 240),
          viralityScore: clamp(Number(moment.viralityScore) || 60, 0, 100),
          scoreBreakdown: breakdown,
          reason: (moment.reason || "").slice(0, 600),
        });
      }
      if (collected.length >= perBlock * 2) break;
    }

    // Remove near-duplicates and clamp to the requested count.
    const unique: MomentSuggestion[] = [];
    for (const moment of collected.sort((a, b) => b.viralityScore - a.viralityScore)) {
      const overlaps = unique.some(
        (existing) =>
          Math.abs(existing.startSeconds - moment.startSeconds) < 5 ||
          (moment.startSeconds < existing.endSeconds && moment.endSeconds > existing.startSeconds),
      );
      if (!overlaps) unique.push(moment);
      if (unique.length >= input.requested) break;
    }
    return unique;
  }

  async captions(input: CaptionInput): Promise<CaptionResult> {
    const isEn = input.language.toLowerCase().startsWith("en");
    const kindList = input.kinds
      .map((kind) => `- "${kind}": ${CAPTION_KIND_LABEL[kind]}`)
      .join("\n");
    const voice = input.brandVoiceSample?.trim()
      ? isEn
        ? `Match this brand voice sample closely:\n"""${input.brandVoiceSample.slice(0, 3000)}"""`
        : `Tiru gaya bahasa brand berikut sedekat mungkin:\n"""${input.brandVoiceSample.slice(0, 3000)}"""`
      : "";
    const tone = input.tone ? `Preferred tone: ${input.tone}.` : "";
    const system = isEn
      ? "You are a social media copywriter. Output valid JSON only, with one key per requested format."
      : "Anda adalah copywriter media sosial profesional. Keluarkan JSON valid saja, satu key untuk setiap format yang diminta.";
    const user = isEn
      ? `Clip title: ${input.clipTitle}
Transcript: ${input.transcript.slice(0, 6000)}
Platforms: ${input.platforms.join(", ")}
${voice}
${tone}

Write these formats:
${kindList}

JSON shape: {${input.kinds.map((kind) => `"${kind}":"..."`).join(",")}}`
      : `Judul klip: ${input.clipTitle}
Transkrip: ${input.transcript.slice(0, 6000)}
Platform: ${input.platforms.join(", ")}
${voice}
${tone}

Buat format berikut:
${kindList}

Bentuk JSON: {${input.kinds.map((kind) => `"${kind}":"..."`).join(",")}}`;

    const raw = await this.chat(
      [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      0.8,
    );
    const parsed = this.parseJson<Record<string, string>>(raw);
    const captions: Partial<Record<CaptionKind, string>> = {};
    for (const kind of input.kinds) {
      const value = parsed[kind];
      if (typeof value === "string" && value.trim()) {
        captions[kind] = value.trim().slice(0, 4000);
      }
    }
    return { captions, provider: this.name, demo: false };
  }

  async translate(input: TranslateInput): Promise<TranscriptSegment[]> {
    if (input.segments.length === 0) return [];
    const chunkSize = 80;
    const translated: TranscriptSegment[] = [];
    for (let i = 0; i < input.segments.length; i += chunkSize) {
      const chunk = input.segments.slice(i, i + chunkSize);
      const payload = chunk.map((segment) => ({ id: segment.id, text: segment.text }));
      const raw = await this.chat(
        [
          {
            role: "system",
            content:
              "You are a professional subtitle translator. Translate each subtitle line, keep meaning and tone, do not merge or split items. Output JSON only.",
          },
          {
            role: "user",
            content: `Translate to ${input.targetLanguage}. Return {"items":[{"id":number,"text":"..."}]}\n\n${JSON.stringify(payload)}`,
          },
        ],
        0.2,
      );
      const parsed = this.parseJson<{ items?: Array<{ id: number; text: string }> }>(raw);
      const map = new Map((parsed.items ?? []).map((item) => [item.id, item.text]));
      for (const segment of chunk) {
        translated.push({ ...segment, text: map.get(segment.id) ?? segment.text });
      }
    }
    return translated;
  }
}
