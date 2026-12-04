export type PlatformOption =
  | "SportyBet Instant Virtual"
  | "Bet9ja Virtual"
  | "BetKing Virtual"
  | "1xBet Virtual"
  | "General Virtual Football";

export const PLATFORM_OPTIONS: readonly PlatformOption[] = [
  "Bet9ja Virtual",
  "SportyBet Instant Virtual",
  "BetKing Virtual",
  "1xBet Virtual",
  "General Virtual Football",
] as const;

export const DEFAULT_PLATFORM: PlatformOption = "SportyBet Instant Virtual";

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export interface UploadedScreenshot {
  id: string;
  name: string;
  sizeBytes: number;
  mimeType: AllowedImageMimeType;
  base64: string;
  previewUrl: string;
}

export interface AnalyzeRequestPayload {
  platform: string;
  images: Array<{
    base64: string;
    mimeType: string;
  }>;
}

export type RiskLevel = "Low Risk" | "Medium Risk" | "High Value";

export interface CorrectScoreSuggestion {
  scoreline: string;
  note: string;
}

export interface MatchAnalysisResult {
  extractedMatch: {
    homeTeam: string;
    awayTeam: string;
    leagueOrPlatform: string;
    matchweekOrRound: string;
    odds1X2: {
      home: string;
      draw: string;
      away: string;
    };
  };
  primaryPick: {
    market: string;
    selection: string;
    confidencePercentage: number;
    impliedProbability: string;
    riskLevel: RiskLevel;
  };
  secondaryMarkets: {
    market1X2: string;
    overUnder: string;
    btts: string;
    topCorrectScores: CorrectScoreSuggestion[];
  };
  detailedReasoning: string[];
  dataLimitationsNote: string;
}

export interface EngineHealthResponse {
  ready: boolean;
  model: string;
}
