import { categorizeItem } from "./categorizer.js";

export function normalizeBarcode(raw) {
  const cleaned = String(raw ?? "").trim().replace(/[^0-9A-Za-z-]/g, "");
  return cleaned;
}

export function isValidBarcode(raw) {
  const code = normalizeBarcode(raw);
  if (code.length < 4 || code.length > 32) return false;
  // Numeric barcodes (UPC-E, EAN-8, UPC-A, EAN-13, GTIN-14) or alphanumeric CODE-128
  return /^[0-9A-Za-z-]+$/.test(code);
}

const OFF_TAG_CATEGORY_MAP = [
  ["frozen", "frozen"],
  ["ice-cream", "frozen"],
  ["ice-creams", "frozen"],
  ["cheeses", "cheese"],
  ["cheese", "cheese"],
  ["hummus", "cheese"],
  ["tofu", "cheese"],
  ["milks", "dairy"],
  ["milk", "dairy"],
  ["yogurts", "dairy"],
  ["yogurt", "dairy"],
  ["butters", "dairy"],
  ["butter", "dairy"],
  ["eggs", "dairy"],
  ["dairies", "dairy"],
  ["breads", "bakery"],
  ["bread", "bakery"],
  ["bagels", "bakery"],
  ["tortillas", "bakery"],
  ["pastries", "bakery"],
  ["bakery", "bakery"],
  ["meats", "meat"],
  ["poultry", "meat"],
  ["chicken", "meat"],
  ["beef", "meat"],
  ["pork", "meat"],
  ["seafood", "meat"],
  ["fishes", "meat"],
  ["sausages", "meat"],
  ["bacon", "meat"],
  ["fruits", "produce"],
  ["vegetables", "produce"],
  ["produce", "produce"],
  ["fresh-fruits", "produce"],
  ["fresh-vegetables", "produce"],
  ["beverages", "beverages"],
  ["waters", "beverages"],
  ["sodas", "beverages"],
  ["juices", "beverages"],
  ["coffees", "beverages"],
  ["teas", "beverages"],
  ["snacks", "snacks"],
  ["chips", "snacks"],
  ["cereals", "snacks"],
  ["crackers", "snacks"],
  ["cookies", "snacks"],
  ["chocolates", "snacks"],
  ["candies", "snacks"],
  ["nuts", "snacks"],
  ["flours", "baking"],
  ["sugars", "baking"],
  ["spices", "baking"],
  ["baking", "baking"],
  ["oils", "baking"],
  ["vinegars", "baking"],
  ["pastas", "pantry"],
  ["sauces", "pantry"],
  ["soups", "pantry"],
  ["canned", "pantry"],
  ["legumes", "pantry"],
  ["beans", "pantry"],
  ["rices", "pantry"],
  ["condiments", "pantry"],
  ["household", "household"],
  ["detergent", "household"],
  ["cleaning", "household"],
  ["hygiene", "household"],
  ["pet-food", "household"],
];

export function mapOffCategoriesToKey(categoriesTags, fallbackName = "") {
  const tags = Array.isArray(categoriesTags) ? categoriesTags : [];
  for (const tag of tags) {
    const clean = String(tag || "").replace(/^[a-z]{2}:/i, "").toLowerCase();
    for (const [needle, categoryKey] of OFF_TAG_CATEGORY_MAP) {
      if (clean === needle || clean.includes(needle)) {
        return categoryKey;
      }
    }
  }
  return categorizeItem(fallbackName);
}

export function extractOpenFoodFactsImage(product) {
  if (!product || typeof product !== "object") return null;
  const candidates = [
    product.image_front_small_url,
    product.image_small_url,
    product.image_url,
  ];
  for (const raw of candidates) {
    const url = String(raw || "").trim();
    if (/^https:\/\//i.test(url)) return url;
    if (/^http:\/\//i.test(url)) return url.replace(/^http:\/\//i, "https://");
  }
  return null;
}

export function parseOpenFoodFactsResponse(barcode, payload) {
  if (!payload || payload.status !== 1 || !payload.product) {
    return null;
  }
  const p = payload.product;
  const rawName = String(p.product_name || "").trim();
  const brand = String(p.brands || "").split(",")[0].trim();
  const quantity = String(p.quantity || "").trim();

  if (!rawName && !brand) return null;

  const displayName = rawName || brand;
  const category_key = mapOffCategoriesToKey(p.categories_tags, displayName);
  const image_url = extractOpenFoodFactsImage(p);

  return {
    barcode: normalizeBarcode(barcode),
    product_name: displayName,
    brand,
    default_quantity: quantity,
    category_key,
    image_url,
    source: "openfoodfacts",
  };
}

export async function lookupBarcode(rawCode, customBarcodes = [], options = {}) {
  const code = normalizeBarcode(rawCode);
  if (!isValidBarcode(code)) {
    return { status: "invalid", barcode: code };
  }

  // 1. Check saved household/local custom barcodes first (instant!)
  const saved = (customBarcodes || []).find(
    (entry) => normalizeBarcode(entry.barcode) === code
  );
  if (saved) {
    return {
      status: "found",
      source: "saved",
      product: {
        barcode: code,
        product_name: saved.product_name,
        brand: saved.brand || "",
        default_quantity: saved.default_quantity || "",
        category_key: saved.category_key || categorizeItem(saved.product_name),
        image_url: saved.image_url || null,
        source: "saved",
      },
    };
  }

  // 2. Fetch Open Food Facts v2 API with clean timeout handling
  const fetchFn = options.fetchFn || globalThis.fetch;
  const timeoutMs = options.timeoutMs ?? 6000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,brands,categories_tags,quantity,image_front_small_url,image_small_url,image_url`;
    const res = await fetchFn(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      return { status: "not_found", barcode: code };
    }
    const json = await res.json();
    const parsed = parseOpenFoodFactsResponse(code, json);
    if (!parsed) {
      return { status: "not_found", barcode: code };
    }
    return { status: "found", source: "openfoodfacts", product: parsed };
  } catch (err) {
    const isAbort = err && (err.name === "AbortError" || /abort/i.test(String(err.message)));
    return {
      status: "error",
      barcode: code,
      error: isAbort ? "Lookup timed out. Enter product name manually to save it." : "Couldn't reach product database. Enter name manually.",
    };
  } finally {
    clearTimeout(timer);
  }
}
