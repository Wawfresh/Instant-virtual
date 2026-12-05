import type { AllowedImageMimeType } from "../types/analysis";
import type { SlipAnalysisResult } from "../types/site";

export interface SlipAnalysisResponse {
  result: SlipAnalysisResult;
  creditsLeft?: number;
}

const POLL_INTERVAL_MS = 900;
const MAX_POLL_DURATION_MS = 90_000;
const MAX_START_NETWORK_RETRIES = 2;
const MAX_POLL_NETWORK_FAILURES = 4;

export function resolveSupportedSlipMime(file: File): AllowedImageMimeType | null {
  const raw = file.type.trim().toLowerCase();
  if (raw === "image/png" || raw === "image/jpeg" || raw === "image/webp") {
    return raw;
  }
  if (raw === "image/jpg") {
    return "image/jpeg";
  }

  const name = file.name.toLowerCase();
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
  if (name.endsWith(".webp")) return "image/webp";
  return null;
}

function isNetworkFetchError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  if (err instanceof TypeError) return true;
  const msg = String((err as { message?: string }).message ?? "");
  return /load failed|failed to fetch|networkerror|network request failed/i.test(
    msg
  );
}

function createClientRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function fallbackDirectAnalysis(
  token: string,
  base64: string,
  mimeType: AllowedImageMimeType
): Promise<SlipAnalysisResponse> {
  const res = await fetch("/api/analyze-slip", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ base64, mimeType }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    result?: SlipAnalysisResult;
    creditsLeft?: number;
    error?: string;
  };

  if (!res.ok || !data.result) {
    throw new Error(data.error ?? "Analysis failed.");
  }

  return {
    result: data.result,
    creditsLeft: data.creditsLeft,
  };
}

export async function submitSlipForAnalysis(
  token: string,
  base64: string,
  mimeType: AllowedImageMimeType
): Promise<SlipAnalysisResponse> {
  const clientRequestId = createClientRequestId();
  let startRes: Response | null = null;
  let lastStartErr: unknown = null;

  for (let attempt = 0; attempt <= MAX_START_NETWORK_RETRIES; attempt++) {
    try {
      const res = await fetch("/api/analyze-slip/start", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ base64, mimeType, clientRequestId }),
      });

      if (res.status >= 502 && res.status <= 504 && attempt < MAX_START_NETWORK_RETRIES) {
        await sleep(650 * (attempt + 1));
        continue;
      }

      startRes = res;
      break;
    } catch (err) {
      lastStartErr = err;
      if (isNetworkFetchError(err) && attempt < MAX_START_NETWORK_RETRIES) {
        await sleep(650 * (attempt + 1));
        continue;
      }
      throw new Error(
        isNetworkFetchError(err)
          ? "Connection interrupted while uploading screenshot. Please check your internet and try again."
          : err instanceof Error
          ? err.message
          : "Analysis failed."
      );
    }
  }

  if (!startRes) {
    throw new Error(
      isNetworkFetchError(lastStartErr)
        ? "Connection interrupted while uploading screenshot. Please check your internet and try again."
        : "Analysis failed."
    );
  }

  // Backward-compatible fallback if an older endpoint is active
  if (startRes.status === 404 || startRes.status === 405) {
    return fallbackDirectAnalysis(token, base64, mimeType);
  }

  const startData = (await startRes.json().catch(() => ({}))) as {
    jobId?: string;
    status?: "processing" | "completed" | "failed";
    result?: SlipAnalysisResult;
    creditsLeft?: number;
    error?: string;
  };

  if (!startRes.ok) {
    if (startRes.status === 413) {
      throw new Error(
        startData.error ?? "Screenshot is too large — try cropping or picking a smaller image."
      );
    }
    throw new Error(startData.error ?? "Could not start slip analysis.");
  }

  if (startData.status === "completed" && startData.result) {
    return {
      result: startData.result,
      creditsLeft: startData.creditsLeft,
    };
  }

  if (!startData.jobId) {
    throw new Error(startData.error ?? "Could not start slip analysis.");
  }

  const jobId = startData.jobId;
  const startedAt = Date.now();
  let consecutivePollNetworkErrors = 0;

  while (Date.now() - startedAt < MAX_POLL_DURATION_MS) {
    await sleep(POLL_INTERVAL_MS);

    let pollRes: Response;
    try {
      pollRes = await fetch(
        `/api/analyze-slip/status/${encodeURIComponent(jobId)}`,
        {
          method: "GET",
          cache: "no-store",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      consecutivePollNetworkErrors = 0;
    } catch (err) {
      if (isNetworkFetchError(err)) {
        consecutivePollNetworkErrors += 1;
        if (consecutivePollNetworkErrors <= MAX_POLL_NETWORK_FAILURES) {
          continue;
        }
        throw new Error(
          "Connection interrupted while waiting for AI prediction. Please try again."
        );
      }
      throw err;
    }

    if (pollRes.status >= 502 && pollRes.status <= 504) {
      consecutivePollNetworkErrors += 1;
      if (consecutivePollNetworkErrors <= MAX_POLL_NETWORK_FAILURES) {
        continue;
      }
      throw new Error("Server temporarily busy. Please try again.");
    }

    const pollData = (await pollRes.json().catch(() => ({}))) as {
      status?: "processing" | "completed" | "failed";
      result?: SlipAnalysisResult;
      creditsLeft?: number;
      error?: string;
    };

    if (!pollRes.ok) {
      throw new Error(pollData.error ?? "Could not check analysis status.");
    }

    if (pollData.status === "completed" && pollData.result) {
      return {
        result: pollData.result,
        creditsLeft: pollData.creditsLeft,
      };
    }

    if (pollData.status === "failed") {
      throw new Error(
        pollData.error ?? "Could not complete slip analysis. Try again."
      );
    }
  }

  throw new Error(
    "Analysis is taking longer than expected. Please try again with a clearer screenshot."
  );
}
