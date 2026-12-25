import crypto from "node:crypto";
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
import { formatDuration } from "@/lib/utils";

interface DemoBlock {
  category: string;
  hook: string;
  text: string;
  score: number;
  breakdown: ScoreBreakdown;
}

const ID_BLOCKS: DemoBlock[] = [
  {
    category: "hook",
    hook: "Kebanyakan orang salah memahami cara kerja konsistensi.",
    text: "Kebanyakan orang berhenti bukan karena tidak punya bakat. Mereka berhenti karena mengukur hasil terlalu cepat. Kalau kamu bisa bertahan tiga bulan lebih lama dari orang lain, peluangmu menang jauh lebih besar.",
    score: 93,
    breakdown: { hook: 95, retention: 92, storytelling: 88, emotion: 90, information: 89, relevance: 94 },
  },
  {
    category: "story",
    hook: "Saya pernah kehilangan semua penonton saya dalam satu malam.",
    text: "Tahun lalu saya mengunggah video yang saya kira akan meledak. Ternyata hanya seratus orang menonton. Dari situ saya belajar bahwa algoritma tidak membenci kita, ia hanya menguji apakah kita layak dipertahankan.",
    score: 91,
    breakdown: { hook: 93, retention: 90, storytelling: 95, emotion: 92, information: 82, relevance: 90 },
  },
  {
    category: "insight",
    hook: "Tiga detik pertama menentukan seluruh hidup video kamu.",
    text: "Riset menunjukkan penonton memutuskan dalam tiga detik. Jadi jangan mulai dengan perkenalan. Mulailah dengan masalah, lalu janjikan solusi. Itu perbedaan antara video yang dilewati dan video yang disimpan.",
    score: 89,
    breakdown: { hook: 94, retention: 88, storytelling: 78, emotion: 80, information: 94, relevance: 92 },
  },
  {
    category: "tutorial",
    hook: "Ini cara membuat satu video menjadi sepuluh konten.",
    text: "Rekam satu sesi panjang, lalu potong menjadi momen-momen kecil. Setiap momen harus punya satu ide utuh. Tambahkan subtitle, ubah rasio, dan unggah ke platform berbeda dengan caption yang disesuaikan.",
    score: 86,
    breakdown: { hook: 88, retention: 84, storytelling: 74, emotion: 70, information: 95, relevance: 90 },
  },
  {
    category: "emotional",
    hook: "Komentar ini mengubah cara saya membuat konten.",
    text: "Seorang penonton menulis bahwa video saya membantunya bangkit dari masa sulit. Saat itu saya sadar, angka bukan tujuan akhir. Kita membuat konten untuk manusia, bukan untuk grafik.",
    score: 88,
    breakdown: { hook: 85, retention: 86, storytelling: 90, emotion: 97, information: 70, relevance: 84 },
  },
  {
    category: "contrarian",
    hook: "Berhenti mengejar viral. Ini yang sebenarnya kamu butuhkan.",
    text: "Viral itu kebetulan, tapi kepercayaan itu aset. Seribu penonton setia lebih berharga daripada satu juta penonton yang lupa besok. Bangun audiens yang menunggu, bukan audiens yang kebetulan lewat.",
    score: 90,
    breakdown: { hook: 92, retention: 88, storytelling: 82, emotion: 86, information: 84, relevance: 93 },
  },
  {
    category: "actionable",
    hook: "Formula hook yang bisa kamu pakai hari ini.",
    text: "Gunakan pola ini: kondisi yang dialami penonton, kesalahan yang mereka lakukan, lalu janji hasil. Contohnya, kamu sudah rajin upload tapi tidak ada penonton karena hook-mu lemah. Ini cara memperbaikinya.",
    score: 87,
    breakdown: { hook: 90, retention: 85, storytelling: 72, emotion: 76, information: 92, relevance: 91 },
  },
  {
    category: "story",
    hook: "Klien saya menaikkan penjualan tanpa menambah iklan.",
    text: "Kami hanya mengubah satu hal: struktur cerita. Bukan kamera baru, bukan lampu mahal. Ternyata penonton membeli alasan, bukan spesifikasi produk.",
    score: 84,
    breakdown: { hook: 82, retention: 83, storytelling: 91, emotion: 80, information: 78, relevance: 88 },
  },
  {
    category: "insight",
    hook: "Algoritma tidak membaca isi pikiranmu.",
    text: "Platform hanya membaca sinyal perilaku: berapa lama orang menonton, apakah mereka berhenti, apakah mereka menulis komentar. Kalau kamu ingin distribusi lebih baik, buat sinyal itu lebih kuat.",
    score: 85,
    breakdown: { hook: 86, retention: 88, storytelling: 70, emotion: 72, information: 90, relevance: 86 },
  },
  {
    category: "actionable",
    hook: "Ubah satu kalimat menjadi caption yang menjual.",
    text: "Ambil satu kalimat paling tajam dari videomu. Jadikan baris pertama caption. Tambahkan konteks satu kalimat, lalu ajakan bertindak yang jelas. Selesai dalam dua menit.",
    score: 80,
    breakdown: { hook: 78, retention: 76, storytelling: 68, emotion: 66, information: 90, relevance: 88 },
  },
];

const EN_BLOCKS: DemoBlock[] = [
  {
    category: "hook",
    hook: "Most people misunderstand how consistency actually works.",
    text: "People do not quit because they lack talent. They quit because they measure results too early. If you can hold on three months longer than everyone else, your odds of winning go up dramatically.",
    score: 93,
    breakdown: { hook: 95, retention: 92, storytelling: 88, emotion: 90, information: 89, relevance: 94 },
  },
  {
    category: "story",
    hook: "I lost my entire audience in one night.",
    text: "Last year I posted a video I was sure would explode. A hundred people watched it. That was the day I learned the algorithm does not hate you, it just tests whether you deserve to be kept.",
    score: 91,
    breakdown: { hook: 93, retention: 90, storytelling: 95, emotion: 92, information: 82, relevance: 90 },
  },
  {
    category: "insight",
    hook: "The first three seconds decide the life of your video.",
    text: "Research shows viewers decide in three seconds. So do not open with an introduction. Open with the problem, then promise the solution. That is the difference between a scroll and a save.",
    score: 89,
    breakdown: { hook: 94, retention: 88, storytelling: 78, emotion: 80, information: 94, relevance: 92 },
  },
  {
    category: "tutorial",
    hook: "This is how you turn one video into ten posts.",
    text: "Record one long session, then cut it into small moments. Each moment needs one complete idea. Add subtitles, change the aspect ratio, and publish to each platform with an adapted caption.",
    score: 86,
    breakdown: { hook: 88, retention: 84, storytelling: 74, emotion: 70, information: 95, relevance: 90 },
  },
  {
    category: "emotional",
    hook: "This comment changed how I create content.",
    text: "A viewer wrote that my video helped them get through a hard season. That was the moment I realised numbers are not the goal. We make content for people, not for charts.",
    score: 88,
    breakdown: { hook: 85, retention: 86, storytelling: 90, emotion: 97, information: 70, relevance: 84 },
  },
  {
    category: "contrarian",
    hook: "Stop chasing virality. Here is what you actually need.",
    text: "Going viral is luck, but trust is an asset. A thousand loyal viewers beat a million who forget you tomorrow. Build an audience that waits for you, not one that stumbles past.",
    score: 90,
    breakdown: { hook: 92, retention: 88, storytelling: 82, emotion: 86, information: 84, relevance: 93 },
  },
  {
    category: "actionable",
    hook: "A hook formula you can use today.",
    text: "Use this pattern: the situation your viewer is in, the mistake they are making, and the result you promise. For example, you post every day but nobody watches because your hook is weak. Here is the fix.",
    score: 87,
    breakdown: { hook: 90, retention: 85, storytelling: 72, emotion: 76, information: 92, relevance: 91 },
  },
  {
    category: "story",
    hook: "My client raised sales without spending more on ads.",
    text: "We changed one thing: the story structure. Not a new camera, not expensive lights. It turns out people buy the reason behind a product, not the specification.",
    score: 84,
    breakdown: { hook: 82, retention: 83, storytelling: 91, emotion: 80, information: 78, relevance: 88 },
  },
  {
    category: "insight",
    hook: "The algorithm cannot read your mind.",
    text: "The platform only reads behaviour: how long people watched, whether they paused, whether they commented. If you want better distribution, make those signals stronger.",
    score: 85,
    breakdown: { hook: 86, retention: 88, storytelling: 70, emotion: 72, information: 90, relevance: 86 },
  },
  {
    category: "actionable",
    hook: "Turn one sentence into a caption that converts.",
    text: "Take the sharpest sentence in your video. Make it the first line of your caption. Add one line of context, then a clear call to action. Done in two minutes.",
    score: 80,
    breakdown: { hook: 78, retention: 76, storytelling: 68, emotion: 66, information: 90, relevance: 88 },
  },
];

function blocksFor(language: string): DemoBlock[] {
  return language.toLowerCase().startsWith("en") ? EN_BLOCKS : ID_BLOCKS;
}

function seededNumber(seed: string, max: number): number {
  const hash = crypto.createHash("sha256").update(seed).digest();
  return hash.readUInt32BE(0) % max;
}

export class DemoAIProvider implements AIProvider {
  readonly name = "demo" as const;
  readonly demo = true;

  async transcribe(input: TranscribeInput): Promise<TranscriptResult> {
    const language = input.language || "id";
    const blocks = blocksFor(language);
    const duration = Math.max(30, input.duration || 600);
    // Build a coherent synthetic transcript that spans the whole duration.
    const segments: TranscriptSegment[] = [];
    const wordsPerSecond = 2.4;
    let cursor = 0;
    let index = 0;
    while (cursor < duration - 1) {
      const block = blocks[index % blocks.length];
      const words = block.text.split(/\s+/).length;
      const segmentDuration = Math.min(
        Math.max(6, words / wordsPerSecond),
        duration - cursor,
      );
      segments.push({
        id: segments.length,
        start: Number(cursor.toFixed(2)),
        end: Number((cursor + segmentDuration).toFixed(2)),
        text: block.text,
        speaker: index % 3 === 2 ? "Pembicara 2" : "Pembicara 1",
      });
      cursor += segmentDuration + 0.35;
      index += 1;
    }
    if (segments.length === 0) {
      segments.push({
        id: 0,
        start: 0,
        end: Math.max(5, duration),
        text:
          language.startsWith("en")
            ? "This is a demo transcript generated without speech recognition."
            : "Ini adalah transkrip demo yang dihasilkan tanpa pengenalan suara.",
        speaker: "Pembicara 1",
      });
    }
    const talkMap = new Map<string, number>();
    for (const segment of segments) {
      const speaker = segment.speaker || "Pembicara 1";
      talkMap.set(speaker, (talkMap.get(speaker) || 0) + (segment.end - segment.start));
    }
    input.onProgress?.(100, "Transkripsi demo selesai");

    return {
      provider: "demo",
      language,
      fullText: segments.map((s) => s.text).join(" "),
      segments,
      wordsAvailable: false,
      speakers: Array.from(talkMap.entries()).map(([label, seconds], i) => ({
        label,
        color: ["#8B5CF6", "#3B82F6", "#22D3EE"][i % 3],
        talk_seconds: Math.round(seconds),
      })),
      demo: true,
    };
  }

  async analyze(input: AnalyzeInput): Promise<MomentSuggestion[]> {
    const blocks = blocksFor(input.language);
    const allSegments = input.segments;
    if (allSegments.length === 0) return [];
    const candidates: MomentSuggestion[] = [];

    for (let i = 0; i < allSegments.length; i += 1) {
      const segment = allSegments[i];
      const block = blocks[i % blocks.length];
      // Optionally merge following segments until the clip reaches the minimum duration.
      let end = segment.end;
      let text = segment.text;
      let j = i + 1;
      while (end - segment.start < input.clipMinSeconds && j < allSegments.length) {
        end = allSegments[j].end;
        text = `${text} ${allSegments[j].text}`;
        j += 1;
      }
      const duration = Math.min(end, segment.start + input.clipMaxSeconds) - segment.start;
      if (duration < Math.min(6, input.clipMinSeconds)) continue;
      const jitter = seededNumber(`${input.title}-${i}`, 7) - 3;
      const score = Math.max(40, Math.min(99, block.score + jitter));
      candidates.push({
        title: block.hook.replace(/^["“]|["”]$/g, "").slice(0, 90),
        startSeconds: Number(segment.start.toFixed(2)),
        endSeconds: Number((segment.start + duration).toFixed(2)),
        durationSeconds: Number(duration.toFixed(2)),
        transcriptText: text.slice(0, 2000),
        category: block.category,
        hook: block.hook,
        viralityScore: score,
        scoreBreakdown: block.breakdown,
        reason: input.language.startsWith("en")
          ? `Demo analysis: strong opening, a single complete idea, and an emotional payoff. This score is an AI estimate, not a guarantee of reach. Segment starts at ${formatDuration(segment.start)}.`
          : `Analisis demo: pembuka kuat, satu ide utuh, dan penutup yang emosional. Skor ini estimasi AI, bukan jaminan jangkauan. Segmen dimulai pada ${formatDuration(segment.start)}.`,
      });
    }

    const seen = new Set<string>();
    return candidates
      .sort((a, b) => b.viralityScore - a.viralityScore)
      .filter((moment) => {
        const key = `${Math.round(moment.startSeconds / 5)}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, input.requested);
  }

  async captions(input: CaptionInput): Promise<CaptionResult> {
    const isEn = input.language.toLowerCase().startsWith("en");
    const quote = input.transcript
      .split(/(?<=[.!?])\s+/)
      .find((sentence) => sentence.length > 40 && sentence.length < 180)
      ?.trim() || input.clipTitle;
    const title = input.clipTitle.replace(/^["“]|["”]$/g, "");
    const hashtags = isEn
      ? "#ContentCreator #VideoMarketing #ShortForm #ClipGeniusAI #CreatorTips"
      : "#KreatorKonten #VideoMarketing #KontenPendek #ClipGeniusAI #TipsKreator";
    const captions: Partial<Record<CaptionKind, string>> = {};

    const templates: Record<CaptionKind, string> = {
      instagram: isEn
        ? `${title}\n\n${quote}\n\nSave this for the next time you post. Which part hit hardest? Tell me below 👇\n\n${hashtags}`
        : `${title}\n\n${quote}\n\nSimpan postingan ini untuk saat kamu butuh pengingat. Bagian mana yang paling relate? Tulis di komentar 👇\n\n${hashtags}`,
      tiktok: isEn
        ? `${title} 👀 ${quote} #fyp #creator #contentstrategy #clipgeniusai`
        : `${title} 👀 ${quote} #fyp #kreator #strategikonten #clipgeniusai`,
      youtube_title: isEn
        ? `${title} | ClipGenius AI Shorts`
        : `${title} | ClipGenius AI Shorts`,
      youtube_description: isEn
        ? `${title}\n\n${input.transcript.slice(0, 700)}\n\nMade with ClipGenius AI.\n\n${hashtags}`
        : `${title}\n\n${input.transcript.slice(0, 700)}\n\nDibuat dengan ClipGenius AI.\n\n${hashtags}`,
      linkedin: isEn
        ? `${title}\n\n${quote}\n\nThree takeaways:\n1. Clarity beats cleverness.\n2. Consistency compounds.\n3. Distribution is a skill.\n\nWhat would you add?`
        : `${title}\n\n${quote}\n\nTiga pelajaran:\n1. Kejelasan mengalahkan kepintaran.\n2. Konsistensi itu bunga majemuk.\n3. Distribusi adalah keterampilan.\n\nApa yang ingin kamu tambahkan?`,
      x_thread: isEn
        ? `1/ ${title}\n\n2/ ${quote}\n\n3/ Build the habit before you chase the algorithm.\n\n4/ Full clip on my profile.`
        : `1/ ${title}\n\n2/ ${quote}\n\n3/ Bangun kebiasaan sebelum mengejar algoritma.\n\n4/ Klip lengkap ada di profil saya.`,
      summary: isEn
        ? `In this clip: ${input.transcript.slice(0, 400)}`
        : `Dalam klip ini: ${input.transcript.slice(0, 400)}`,
      quote: `“${quote.replace(/^["“]|["”]$/g, "")}”`,
      hashtags,
    };

    for (const kind of input.kinds) {
      captions[kind] = templates[kind];
    }
    return { captions, provider: "demo", demo: true };
  }

  async translate(input: TranslateInput): Promise<TranscriptSegment[]> {
    return input.segments.map((segment) => ({ ...segment, text: segment.text }));
  }
}
