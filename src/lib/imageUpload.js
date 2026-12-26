export const MAX_IMAGE_EDGE = 640;
export const JPEG_QUALITY = 0.78;
export const MAX_LOCAL_DATA_URL_BYTES = 180_000;
export const STORAGE_BUCKET = "item-images";

export function isDataUrl(value) {
  return typeof value === "string" && value.startsWith("data:image/");
}

function makeUuid() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function dataUrlToBlob(dataUrl) {
  const parts = String(dataUrl || "").split(",");
  if (parts.length < 2) {
    throw new Error("Invalid image data URL");
  }
  const mimeMatch = parts[0].match(/data:([^;]+);base64/i);
  const mimeType = mimeMatch ? mimeMatch[1] : "image/jpeg";
  const binary = atob(parts[1]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

function loadImageElement(objectUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode image file"));
    img.src = objectUrl;
  });
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error("Could not compress image"));
        else resolve(blob);
      },
      type,
      quality
    );
  });
}

/**
 * Resizes & compresses an image File client-side on an offscreen canvas
 * (max 640px longest edge, JPEG quality 0.78).
 * Returns { blob, dataUrl, width, height, bytes }.
 */
export async function compressImageFile(file, options = {}) {
  if (!file) throw new Error("No image selected");
  if (file.type && !file.type.startsWith("image/")) {
    throw new Error("Please select an image file");
  }

  const maxEdge = options.maxEdge ?? MAX_IMAGE_EDGE;
  const initialQuality = options.quality ?? JPEG_QUALITY;
  const maxBytes = options.maxBytes ?? MAX_LOCAL_DATA_URL_BYTES;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const srcW = img.naturalWidth || img.width || 1;
    const srcH = img.naturalHeight || img.height || 1;
    const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
    const width = Math.max(1, Math.round(srcW * scale));
    const height = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable in this browser");

    // Fill warm white background so PNGs with transparency compress cleanly as JPEG
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    let quality = initialQuality;
    let dataUrl = canvas.toDataURL("image/jpeg", quality);
    let blob = await canvasToBlob(canvas, "image/jpeg", quality);

    // Step down quality slightly if the image is unusually noisy/detailed for localStorage
    while (dataUrl.length > maxBytes && quality > 0.45) {
      quality = Math.max(0.45, Number((quality - 0.12).toFixed(2)));
      dataUrl = canvas.toDataURL("image/jpeg", quality);
      blob = await canvasToBlob(canvas, "image/jpeg", quality);
    }

    return {
      blob,
      dataUrl,
      width,
      height,
      bytes: blob.size,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Uploads a compressed item image blob to Supabase Storage bucket `item-images`
 * under `{householdId}/{uuid}.jpg` and returns its public URL.
 */
export async function uploadBlobToStorage({ blob, householdId, supabaseClient }) {
  if (!supabaseClient) throw new Error("Cloud sync is not configured");
  if (!householdId) throw new Error("Household ID required for image upload");

  const path = `${householdId}/${makeUuid()}.jpg`;
  const { error } = await supabaseClient.storage
    .from(STORAGE_BUCKET)
    .upload(path, blob, {
      contentType: "image/jpeg",
      cacheControl: "31536000",
      upsert: false,
    });

  if (error) throw error;

  const { data } = supabaseClient.storage.from(STORAGE_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

/**
 * High-level helper used by AddItemBar, ItemEditorSheet, and BarcodeScannerSheet.
 * Compresses the chosen image, uploads to Storage in cloud mode, or returns
 * a safe compressed data URL in local mode.
 */
export async function processAndStoreItemImage({
  file,
  isCloud = false,
  householdId = null,
  supabaseClient = null,
}) {
  const compressed = await compressImageFile(file);

  if (isCloud && householdId && supabaseClient) {
    const publicUrl = await uploadBlobToStorage({
      blob: compressed.blob,
      householdId,
      supabaseClient,
    });
    return {
      imageUrl: publicUrl,
      bytes: compressed.bytes,
      storage: "cloud",
    };
  }

  return {
    imageUrl: compressed.dataUrl,
    bytes: compressed.bytes,
    storage: "local",
  };
}

/**
 * Migrates a local data URL to Supabase Storage when importing local items/barcodes
 * into a household. Leaves existing remote https:// URLs untouched.
 */
export async function migrateDataUrlIfNeeded({ imageUrl, householdId, supabaseClient }) {
  if (!imageUrl) return null;
  if (!isDataUrl(imageUrl)) return imageUrl;
  if (!householdId || !supabaseClient) return null;

  try {
    const blob = dataUrlToBlob(imageUrl);
    return await uploadBlobToStorage({ blob, householdId, supabaseClient });
  } catch {
    return null;
  }
}
