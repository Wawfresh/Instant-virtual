import type { AllowedImageMimeType } from "../types/analysis";

const MAX_DIMENSION = 1800;
const COMPRESS_THRESHOLD_BYTES = 2 * 1024 * 1024; // 2 MB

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

/**
 * Keeps small, crisp screenshots untouched. Downscales oversized mobile screenshots
 * (> 1800px or > 2 MB) onto a high-clarity canvas so uploads stay fast without
 * degrading odds/table OCR legibility.
 */
export async function prepareScreenshotFile(
  file: File,
  mimeType: AllowedImageMimeType
): Promise<PreparedImageResult> {
  const originalDataUrl = await readFileAsDataUrl(file);

  // Fast path for already compact screenshots
  if (file.size <= COMPRESS_THRESHOLD_BYTES) {
    return {
      base64: extractBase64(originalDataUrl),
      previewUrl: originalDataUrl,
      mimeType,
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
        mimeType,
        sizeBytes: file.size,
      };
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const outputMime: AllowedImageMimeType =
      mimeType === "image/png" ? "image/webp" : mimeType;
    const compressedUrl = canvas.toDataURL(outputMime, 0.9);
    const compressedBase64 = extractBase64(compressedUrl);
    const approxBytes = Math.round((compressedBase64.length * 3) / 4);

    // Only keep compressed output if it genuinely saves bytes
    if (approxBytes < file.size) {
      return {
        base64: compressedBase64,
        previewUrl: compressedUrl,
        mimeType: outputMime,
        sizeBytes: approxBytes,
      };
    }
  } catch {
    // Fall back safely to the original screenshot
  }

  return {
    base64: extractBase64(originalDataUrl),
    previewUrl: originalDataUrl,
    mimeType,
    sizeBytes: file.size,
  };
}
