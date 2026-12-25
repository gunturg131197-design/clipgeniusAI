import type { AspectRatio, ScoreBreakdown, SubtitleSettings, TranscriptSegment } from "@/lib/types";

export const SUBTITLE_PRESETS: Record<
  string,
  { label: string; description: string; settings: Partial<SubtitleSettings> }
> = {
  modern: {
    label: "Modern",
    description: "Bersih, tebal, dan mudah dibaca di semua platform.",
    settings: {
      font: "Arial",
      fontSize: 56,
      primaryColor: "#FFFFFF",
      highlightColor: "#FDE047",
      outlineColor: "#0B0B12",
      bold: true,
      uppercase: false,
      animation: "fade",
      background: false,
    },
  },
  bold: {
    label: "Bold",
    description: "Kapital besar dengan outline tebal, cocok untuk hook.",
    settings: {
      font: "Arial Black",
      fontSize: 62,
      primaryColor: "#FFFFFF",
      highlightColor: "#FACC15",
      outlineColor: "#000000",
      bold: true,
      uppercase: true,
      animation: "pop",
      background: false,
    },
  },
  minimal: {
    label: "Minimalis",
    description: "Tipis dan elegan, tidak menutupi visual.",
    settings: {
      font: "Segoe UI",
      fontSize: 44,
      primaryColor: "#F8FAFC",
      highlightColor: "#A5B4FC",
      outlineColor: "#111827",
      bold: false,
      uppercase: false,
      animation: "fade",
      background: false,
    },
  },
  pop: {
    label: "Pop",
    description: "Warna cerah dan animasi kenyal untuk konten hiburan.",
    settings: {
      font: "Arial Black",
      fontSize: 58,
      primaryColor: "#FFFFFF",
      highlightColor: "#22D3EE",
      outlineColor: "#111827",
      bold: true,
      uppercase: false,
      animation: "pop",
      background: false,
    },
  },
  kotak: {
    label: "Kotak",
    description: "Subtitle dengan latar solid, selalu terbaca.",
    settings: {
      font: "Arial",
      fontSize: 48,
      primaryColor: "#FFFFFF",
      highlightColor: "#C4B5FD",
      outlineColor: "#1E1B4B",
      bold: true,
      uppercase: false,
      animation: "none",
      background: true,
    },
  },
  kreator: {
    label: "Gaya Kreator",
    description: "Highlight per kata dengan warna brand, ala kreator viral.",
    settings: {
      font: "Verdana",
      fontSize: 52,
      primaryColor: "#FFFFFF",
      highlightColor: "#A78BFA",
      outlineColor: "#0B0B12",
      bold: true,
      uppercase: false,
      animation: "karaoke",
      background: false,
    },
  },
};

export const DEFAULT_SUBTITLE_SETTINGS: SubtitleSettings = {
  preset: "modern",
  font: "Arial",
  fontSize: 56,
  primaryColor: "#FFFFFF",
  highlightColor: "#FDE047",
  outlineColor: "#0B0B12",
  position: "bottom",
  bold: true,
  uppercase: false,
  animation: "fade",
  background: false,
  maxWordsPerLine: 4,
};

export function resolveSubtitleSettings(
  preset: string,
  override?: Partial<SubtitleSettings> | null,
): SubtitleSettings {
  const base = SUBTITLE_PRESETS[preset]?.settings ?? {};
  return {
    ...DEFAULT_SUBTITLE_SETTINGS,
    ...base,
    ...(override ?? {}),
    preset,
  };
}

export function hexToAssColor(hex: string, alpha = 0): string {
  const clean = hex.replace("#", "");
  const r = clean.slice(0, 2);
  const g = clean.slice(2, 4);
  const b = clean.slice(4, 6);
  const a = Math.round(Math.min(1, Math.max(0, alpha)) * 255)
    .toString(16)
    .padStart(2, "0")
    .toUpperCase();
  return `&H${a}${b}${g}${r}`.toUpperCase();
}

export function assTime(seconds: number): string {
  const total = Math.max(0, seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = Math.floor(total % 60);
  const cs = Math.round((total - Math.floor(total)) * 100);
  const csSafe = cs >= 100 ? 99 : cs;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(csSafe).padStart(2, "0")}`;
}

function escapeAssText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\{/g, "(")
    .replace(/\}/g, ")")
    .replace(/\r?\n/g, "\\N")
    .trim();
}

interface WordTiming {
  word: string;
  start: number;
  end: number;
}

export interface AssBuildOptions {
  aspect: AspectRatio;
  settings: SubtitleSettings;
  clipStart: number;
  clipEnd: number;
  segments: TranscriptSegment[];
  width: number;
  height: number;
  watermark?: boolean;
}
interface Chunk {
  text: string;
  start: number;
  end: number;
  words: WordTiming[];
}

function collectWords(
  segments: TranscriptSegment[],
  clipStart: number,
  clipEnd: number,
  overrides?: Record<string, string>,
): WordTiming[] {
  const words: WordTiming[] = [];
  for (const segment of segments) {
    if (segment.end <= clipStart || segment.start >= clipEnd) continue;
    const segmentText = overrides?.[String(segment.id)] ?? segment.text;
    if (segment.words && segment.words.length > 0 && !overrides?.[String(segment.id)]) {
      for (const w of segment.words) {
        const start = Math.max(clipStart, w.start);
        const end = Math.min(clipEnd, w.end);
        if (end <= start) continue;
        words.push({
          word: w.word.trim(),
          start: start - clipStart,
          end: end - clipStart,
        });
      }
      continue;
    }
    // Synthesise per-word timings from the segment duration.
    const tokens = segmentText.split(/\s+/).filter(Boolean);
    if (tokens.length === 0) continue;
    const start = Math.max(clipStart, segment.start);
    const end = Math.min(clipEnd, segment.end);
    const span = Math.max(0.4, end - start);
    const step = span / tokens.length;
    tokens.forEach((token, index) => {
      words.push({
        word: token,
        start: start - clipStart + index * step,
        end: start - clipStart + (index + 1) * step,
      });
    });
  }
  return words.sort((a, b) => a.start - b.start);
}

function groupWords(words: WordTiming[], maxWords: number): Chunk[] {
  const chunks: Chunk[] = [];
  let current: WordTiming[] = [];
  const flush = () => {
    if (current.length === 0) return;
    chunks.push({
      text: current.map((w) => w.word).join(" "),
      start: current[0].start,
      end: current[current.length - 1].end,
      words: current,
    });
    current = [];
  };
  for (const word of words) {
    current.push(word);
    const endsSentence = /[.!?…]$/.test(word.word);
    if (current.length >= maxWords || endsSentence) flush();
  }
  flush();
  return chunks;
}

export function buildAss(options: AssBuildOptions): string {
  const { settings, segments, clipStart, clipEnd, width, height } = options;
  const font = settings.font || "Arial";
  const size = Math.round((settings.fontSize * height) / 1920);
  const marginV = Math.round(height * (settings.position === "bottom" ? 0.12 : 0.1));
  const alignment = settings.position === "top" ? 8 : settings.position === "middle" ? 5 : 2;
  const primary = hexToAssColor(settings.primaryColor);
  const highlight = hexToAssColor(settings.highlightColor);
  const outline = hexToAssColor(settings.outlineColor);
  const box = hexToAssColor(settings.outlineColor, 0.25);
  const borderStyle = settings.background ? 3 : 1;
  const outlineWidth = settings.background ? 6 : Math.max(2, Math.round(size * 0.055));
  const shadow = settings.background ? 0 : 2;
  const boldFlag = settings.bold ? -1 : 0;

  const words = collectWords(segments, clipStart, clipEnd, settings.overrides);
  const chunks = groupWords(words, settings.maxWordsPerLine);
  const dialogue: string[] = [];

  const transform = settings.uppercase ? (s: string) => s.toUpperCase() : (s: string) => s;
  const fade = settings.animation === "fade" ? "\\fad(140,140)" : "";
  const pop =
    settings.animation === "pop" ? "\\fscx86\\fscy86\\t(0,140,\\fscx100\\fscy100)\\fad(60,80)" : "";

  for (const chunk of chunks) {
    const text = escapeAssText(transform(chunk.text));
    if (!text) continue;
    if (settings.animation === "karaoke" && chunk.words.length > 0) {
      // One dialogue per word: full line visible, active word highlighted.
      const upperWords = chunk.words.map((w) => escapeAssText(transform(w.word)));
      chunk.words.forEach((word, index) => {
        const parts = upperWords.map((w, i) =>
          i === index ? `{\\c${highlight}\\bord${outlineWidth + 1}}${w}{\\c${primary}\\bord${outlineWidth}}` : w,
        );
        const value = parts.join(" ");
        if (!value.trim()) return;
        dialogue.push(
          `Dialogue: 0,${assTime(word.start)},${assTime(Math.max(word.end, word.start + 0.08))},Default,,0,0,0,,{${fade || pop}}${value}`,
        );
      });
    } else {
      dialogue.push(
        `Dialogue: 0,${assTime(chunk.start)},${assTime(Math.max(chunk.end, chunk.start + 0.25))},Default,,0,0,0,,{${fade}${pop}}${text}`,
      );
    }
  }

  const header = `[Script Info]
Title: ClipGenius AI Subtitles
ScriptType: v4.00+
WrapStyle: 2
ScaledBorderAndShadow: yes
YCbCr Matrix: TV.709
PlayResX: ${width}
PlayResY: ${height}

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,${font},${size},${primary},${highlight},${box},${outline},${boldFlag},0,0,0,100,100,0,0,${borderStyle},${outlineWidth},${shadow},${alignment},${Math.round(width * 0.06)},${Math.round(width * 0.06)},${marginV},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${dialogue.join("\n")}
`;
  return header;
}

export function buildSrt(
  segments: TranscriptSegment[],
  clipStart: number,
  clipEnd: number,
  overrides?: Record<string, string>,
): string {
  const lines: string[] = [];
  let index = 1;
  for (const segment of segments) {
    if (segment.end <= clipStart || segment.start >= clipEnd) continue;
    const start = Math.max(segment.start, clipStart) - clipStart;
    const end = Math.min(segment.end, clipEnd) - clipStart;
    if (end <= start) continue;
    const fmt = (value: number) => {
      const h = String(Math.floor(value / 3600)).padStart(2, "0");
      const m = String(Math.floor((value % 3600) / 60)).padStart(2, "0");
      const s = String(Math.floor(value % 60)).padStart(2, "0");
      const ms = String(Math.round((value - Math.floor(value)) * 1000)).padStart(3, "0");
      return `${h}:${m}:${s},${ms}`;
    };
    const text = (overrides?.[String(segment.id)] ?? segment.text).trim();
    lines.push(`${index}\n${fmt(start)} --> ${fmt(end)}\n${text}\n`);
    index += 1;
  }
  return lines.join("\n");
}

export function clipTranscriptText(
  segments: TranscriptSegment[],
  start: number,
  end: number,
): string {
  return segments
    .filter((s) => s.end > start && s.start < end)
    .map((s) => s.text.trim())
    .join(" ")
    .trim();
}

export function normalizeBreakdown(value: unknown): ScoreBreakdown {
  const fallback: ScoreBreakdown = {
    hook: 60,
    retention: 60,
    storytelling: 60,
    emotion: 60,
    information: 60,
    relevance: 60,
  };
  if (!value || typeof value !== "object") return fallback;
  const input = value as Record<string, unknown>;
  const pick = (key: string) => {
    const raw = Number(input[key]);
    return Number.isFinite(raw) ? Math.max(0, Math.min(100, Math.round(raw))) : 60;
  };
  return {
    hook: pick("hook"),
    retention: pick("retention"),
    storytelling: pick("storytelling"),
    emotion: pick("emotion"),
    information: pick("information"),
    relevance: pick("relevance"),
  };
}
