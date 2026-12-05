import type { AllowedImageMimeType } from "../types/analysis";

const SCREENSHOT_FAST_PATH_BYTES = 220 * 1024; // 220 KB
const SCREENSHOT_TARGET_BYTES = 360 * 1024; // 360 KB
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

async function loadImageFromFile(
  file: File,
  fallbackDataUrl?: string
): Promise<HTMLImageElement> {
  if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
    const objectUrl = URL.createObjectURL(file);
    try {
      return await loadImageElement(objectUrl);
    } catch {
      // Fall through to data URL decoding
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }
  const dataUrl = fallbackDataUrl ?? (await readFileAsDataUrl(file));
  return loadImageElement(dataUrl);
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
 * Optimizes uploaded betting slip screenshots into sharp, lightweight JPEGs
 * (<= 360 KB) so mobile uploads and AI OCR complete fast and reliably without
 * hitting shared-hosting proxy limits or timeouts.
 */
export async function prepareScreenshotFile(
  file: File,
  mimeType: AllowedImageMimeType
): Promise<PreparedImageResult> {
  const originalDataUrl = await readFileAsDataUrl(file);
  const actualOriginalMime = extractMimeType(originalDataUrl, mimeType);

  // Fast path only for already very lightweight images
  if (file.size <= SCREENSHOT_FAST_PATH_BYTES) {
    return {
      base64: extractBase64(originalDataUrl),
      previewUrl: originalDataUrl,
      mimeType: actualOriginalMime,
      sizeBytes: file.size,
    };
  }

  try {
    const img = await loadImageFromFile(file, originalDataUrl);

    const renderJpegPass = (
      maxSide: number,
      quality: number
    ): PreparedImageResult | null => {
      const longestSide = Math.max(img.naturalWidth, img.naturalHeight);
      const scale = longestSide > maxSide ? maxSide / longestSide : 1;
      const targetWidth = Math.max(1, Math.round(img.naturalWidth * scale));
      const targetHeight = Math.max(1, Math.round(img.naturalHeight * scale));

      const canvas = document.createElement("canvas");
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      ctx.fillStyle = "#111111";
      ctx.fillRect(0, 0, targetWidth, targetHeight);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

      const compressedUrl = canvas.toDataURL("image/jpeg", quality);
      const actualMime = extractMimeType(compressedUrl, "image/jpeg");
      const compressedBase64 = extractBase64(compressedUrl);
      const approxBytes = Math.round((compressedBase64.length * 3) / 4);

      return {
        base64: compressedBase64,
        previewUrl: compressedUrl,
        mimeType: actualMime,
        sizeBytes: approxBytes,
      };
    };

    const pass1 = renderJpegPass(1440, 0.8);
    if (pass1 && pass1.sizeBytes <= SCREENSHOT_TARGET_BYTES) {
      return pass1;
    }

    const pass2 = renderJpegPass(1200, 0.7);
    if (pass2 && pass2.sizeBytes <= SCREENSHOT_TARGET_BYTES) {
      return pass2;
    }

    const pass3 = renderJpegPass(1024, 0.62);
    if (pass3) {
      return pass3;
    }
    if (pass2) return pass2;
    if (pass1) return pass1;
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

  const img = await loadImageFromFile(file, originalDataUrl);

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
