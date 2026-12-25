import type {
  CaptionKind,
  ScoreBreakdown,
  Speaker,
  TranscriptSegment,
} from "@/lib/types";

export interface TranscribeInput {
  audioPaths: { path: string; start: number }[];
  language: string;
  duration: number;
  onProgress?: (percent: number, stage: string) => void;
}

export interface TranscriptResult {
  provider: string;
  language: string;
  fullText: string;
  segments: TranscriptSegment[];
  wordsAvailable: boolean;
  speakers: Omit<Speaker, "id" | "transcript_id" | "project_id" | "created_at">[];
  demo: boolean;
}

export interface AnalyzeInput {
  title: string;
  language: string;
  duration: number;
  segments: TranscriptSegment[];
  clipMinSeconds: number;
  clipMaxSeconds: number;
  requested: number;
  targetPlatforms: string[];
}

export interface MomentSuggestion {
  title: string;
  startSeconds: number;
  endSeconds: number;
  durationSeconds: number;
  transcriptText: string;
  category: string;
  hook: string;
  viralityScore: number;
  scoreBreakdown: ScoreBreakdown;
  reason: string;
}

export interface CaptionInput {
  clipTitle: string;
  transcript: string;
  language: string;
  kinds: CaptionKind[];
  brandVoiceSample?: string;
  tone?: string;
  platforms: string[];
}

export interface CaptionResult {
  captions: Partial<Record<CaptionKind, string>>;
  provider: string;
  demo: boolean;
}

export interface TranslateInput {
  segments: TranscriptSegment[];
  targetLanguage: string;
}

export interface AIProvider {
  readonly name: "openai" | "demo";
  readonly demo: boolean;
  transcribe(input: TranscribeInput): Promise<TranscriptResult>;
  analyze(input: AnalyzeInput): Promise<MomentSuggestion[]>;
  captions(input: CaptionInput): Promise<CaptionResult>;
  translate(input: TranslateInput): Promise<TranscriptSegment[]>;
}
