export const MAX_IMAGE_EDGE = 640;
export const JPEG_QUALITY = 0.78;
export const MAX_LOCAL_DATA_URL_BYTES = 180_000;
export const STORAGE_BUCKET = "item-images";

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i;

export function isDataUrl(value) {
  return typeof value === "string" && value.startsWith("data:image/");
}

export function isLikelyImageFile(file) {
  if (!file) return false;
  if (typeof file.type === "string" && file.type.startsWith("image/")) return true;
  if (typeof file.type === "string" && file.type !== "") return false;
  // iOS Safari occasionally leaves file.type empty for camera roll / HEIC picks
  if (typeof file.name === "string" && IMAGE_EXT_RE.test(file.name)) return true;
  // If both type and name are missing (rare blob picks), allow decode attempt
  return true;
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

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode image file"));
    img.src = src;
  });
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read image file"));
    reader.readAsDataURL(file);
  });
}

function canvasToBlobSafe(canvas, type, quality, fallbackDataUrl) {
  if (typeof canvas.toBlob !== "function") {
    return Promise.resolve(dataUrlToBlob(fallbackDataUrl));
  }
  return new Promise((resolve) => {
    try {
      canvas.toBlob(
        (blob) => {
          resolve(blob || dataUrlToBlob(fallbackDataUrl));
        },
        type,
        quality
      );
    } catch {
      resolve(dataUrlToBlob(fallbackDataUrl));
    }
  });
}

async function decodeDrawable(file) {
  // 1. Prefer createImageBitmap with EXIF orientation support (handles iPhone photos cleanly)
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return {
        drawable: bitmap,
        width: bitmap.width || 1,
        height: bitmap.height || 1,
        cleanup: () => {
          if (typeof bitmap.close === "function") bitmap.close();
        },
      };
    } catch {
      // Fall through to Image() decoders (older Safari / HEIC quirks)
    }
  }

  // 2. Object URL -> Image element
  if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await loadImageElement(objectUrl);
      return {
        drawable: img,
        width: img.naturalWidth || img.width || 1,
        height: img.naturalHeight || img.height || 1,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      };
    } catch {
      URL.revokeObjectURL(objectUrl);
    }
  }

  // 3. FileReader data URL -> Image element (most reliable fallback on WebViews / Safari)
  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(dataUrl);
  return {
    drawable: img,
    width: img.naturalWidth || img.width || 1,
    height: img.naturalHeight || img.height || 1,
    cleanup: () => {},
  };
}

/**
 * Resizes & compresses an image File client-side on a canvas
 * (max 640px longest edge, JPEG quality 0.78).
 * Returns { blob, dataUrl, width, height, bytes }.
 */
export async function compressImageFile(file, options = {}) {
  if (!file) throw new Error("No image selected");
  if (!isLikelyImageFile(file)) {
    throw new Error("Please choose a photo (JPG, PNG, WebP, or HEIC).");
  }

  const maxEdge = options.maxEdge ?? MAX_IMAGE_EDGE;
  const initialQuality = options.quality ?? JPEG_QUALITY;
  const maxBytes = options.maxBytes ?? MAX_LOCAL_DATA_URL_BYTES;

  let decoded;
  try {
    decoded = await decodeDrawable(file);
  } catch {
    const isHeic = /\.(heic|heif)$/i.test(file.name || "") || /heic|heif/i.test(file.type || "");
    throw new Error(
      isHeic
        ? "This browser couldn't decode that HEIC photo. Try taking a fresh photo or choosing a JPG/PNG."
        : "Couldn't read that photo. Please try another image."
    );
  }

  try {
    const srcW = decoded.width || 1;
    const srcH = decoded.height || 1;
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
    ctx.drawImage(decoded.drawable, 0, 0, width, height);

    let quality = initialQuality;
    let dataUrl = canvas.toDataURL("image/jpeg", quality);
    let blob = await canvasToBlobSafe(canvas, "image/jpeg", quality, dataUrl);

    // Step down quality slightly if the image is unusually noisy/detailed for localStorage
    while (dataUrl.length > maxBytes && quality > 0.45) {
      quality = Math.max(0.45, Number((quality - 0.12).toFixed(2)));
      dataUrl = canvas.toDataURL("image/jpeg", quality);
      blob = await canvasToBlobSafe(canvas, "image/jpeg", quality, dataUrl);
    }

    return {
      blob,
      dataUrl,
      width,
      height,
      bytes: blob.size,
    };
  } finally {
    decoded.cleanup();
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
 * High-level helper used by AddItemBar, ItemEditorSheet, BarcodeScannerSheet, and quick list photo tap.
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
