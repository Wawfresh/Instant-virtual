import type { AllowedImageMimeType } from "../types/analysis";

const MAX_DIMENSION = 1800;
const COMPRESS_THRESHOLD_BYTES = 900 * 1024; // 900 KB
const RECEIPT_MAX_DIMENSION = 1200;
const RECEIPT_TARGET_BYTES = 350 * 1024; // 350 KB

export interface PreparedImageResult {
  base64: string;
  previewUrl: string;
  mimeType: AllowedImageMimeType;
  sizeBytes: number;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode image dimensions."));
    img.src = src;
  });
}

function extractBase64(dataUrl: string): string {
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) {
    throw new Error("Invalid data URL format.");
  }
  return dataUrl.slice(commaIdx + 1);
}

function extractMimeType(
  dataUrl: string,
  fallback: AllowedImageMimeType
): AllowedImageMimeType {
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,/i);
  if (!match) return fallback;
  const raw = match[1].toLowerCase();
  if (raw === "image/jpg") return "image/jpeg";
  if (raw === "image/png" || raw === "image/jpeg" || raw === "image/webp") {
    return raw;
  }
  return fallback;
}

/**
 * Keeps small, crisp screenshots untouched. Downscales oversized mobile screenshots
 * (> 1800px or > 900 KB) onto a high-clarity canvas so uploads stay fast without
 * degrading odds/table OCR legibility.
 */
export async function prepareScreenshotFile(
  file: File,
  mimeType: AllowedImageMimeType
): Promise<PreparedImageResult> {
  const originalDataUrl = await readFileAsDataUrl(file);
  const actualOriginalMime = extractMimeType(originalDataUrl, mimeType);

  // Fast path for already compact screenshots
  if (file.size <= COMPRESS_THRESHOLD_BYTES) {
    return {
      base64: extractBase64(originalDataUrl),
      previewUrl: originalDataUrl,
      mimeType: actualOriginalMime,
      sizeBytes: file.size,
    };
  }

  try {
    const img = await loadImageElement(originalDataUrl);
    const longestSide = Math.max(img.naturalWidth, img.naturalHeight);
    const scale = longestSide > MAX_DIMENSION ? MAX_DIMENSION / longestSide : 1;
    const targetWidth = Math.max(1, Math.round(img.naturalWidth * scale));
    const targetHeight = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return {
        base64: extractBase64(originalDataUrl),
        previewUrl: originalDataUrl,
        mimeType: actualOriginalMime,
        sizeBytes: file.size,
      };
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const requestedMime: AllowedImageMimeType =
      actualOriginalMime === "image/png" ? "image/jpeg" : actualOriginalMime;
    const compressedUrl = canvas.toDataURL(requestedMime, 0.88);
    const actualMime = extractMimeType(compressedUrl, requestedMime);
    const compressedBase64 = extractBase64(compressedUrl);
    const approxBytes = Math.round((compressedBase64.length * 3) / 4);

    // Only keep compressed output if it genuinely saves bytes
    if (approxBytes < file.size) {
      return {
        base64: compressedBase64,
        previewUrl: compressedUrl,
        mimeType: actualMime,
        sizeBytes: approxBytes,
      };
    }
  } catch {
    // Fall back safely to the original screenshot
  }

  return {
    base64: extractBase64(originalDataUrl),
    previewUrl: originalDataUrl,
    mimeType: actualOriginalMime,
    sizeBytes: file.size,
  };
}

/**
 * Compresses payment receipt screenshots into lightweight JPEGs (< 350 KB)
 * so mobile uploads succeed reliably through shared hosting proxies and MySQL.
 */
export async function prepareReceiptScreenshot(
  file: File
): Promise<PreparedImageResult> {
  const originalDataUrl = await readFileAsDataUrl(file);
  const fallbackMime = extractMimeType(originalDataUrl, "image/jpeg");

  const img = await loadImageElement(originalDataUrl);

  const renderAt = (maxSide: number, quality: number): PreparedImageResult => {
    const longestSide = Math.max(img.naturalWidth, img.naturalHeight);
    const scale = longestSide > maxSide ? maxSide / longestSide : 1;
    const targetWidth = Math.max(1, Math.round(img.naturalWidth * scale));
    const targetHeight = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return {
        base64: extractBase64(originalDataUrl),
        previewUrl: originalDataUrl,
        mimeType: fallbackMime,
        sizeBytes: file.size,
      };
    }

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const outUrl = canvas.toDataURL("image/jpeg", quality);
    const outBase64 = extractBase64(outUrl);
    const outMime = extractMimeType(outUrl, "image/jpeg");
    return {
      base64: outBase64,
      previewUrl: outUrl,
      mimeType: outMime,
      sizeBytes: Math.round((outBase64.length * 3) / 4),
    };
  };

  const firstPass = renderAt(RECEIPT_MAX_DIMENSION, 0.74);
  if (firstPass.sizeBytes <= RECEIPT_TARGET_BYTES) {
    return firstPass;
  }

  return renderAt(900, 0.58);
}
