import { normalizeItemKey, categorizeItem } from "./categorizer.js";
import { resolveAisleForItem, resolveSpotForItem, sortAisles } from "./pathSort.js";

function tokenizeQuery(query) {
  return String(query || "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * Filters grocery list items in real time across name, note, quantity,
 * resolved aisle/area name, and item/remembered spot detail.
 */
export function filterListItems(items, query, storeAisles = [], overrides = [], storeId = null) {
  const list = Array.isArray(items) ? items : [];
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) return list;

  return list.filter((item) => {
    const aisle = resolveAisleForItem(item, storeAisles, overrides, storeId);
    const spot = resolveSpotForItem(item, overrides, storeId);
    const haystack = [
      item?.name,
      item?.note,
      item?.quantity,
      item?.spot,
      spot,
      aisle?.name,
      item?.barcode,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return tokens.every((t) => haystack.includes(t));
  });
}

/**
 * Filters store aisles/areas for the searchable AreaPicker.
 */
export function filterAisles(aisles, query) {
  const ordered = sortAisles(aisles);
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) return ordered;

  return ordered.filter((aisle) => {
    const haystack = [
      aisle?.name,
      ...(Array.isArray(aisle?.category_keys) ? aisle.category_keys : []),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return tokens.every((t) => haystack.includes(t));
  });
}

function scoreMatch(nameLower, queryLower) {
  if (!queryLower) return 1;
  if (nameLower === queryLower) return 100;
  if (nameLower.startsWith(queryLower)) return 80;
  const words = nameLower.split(/[\s-]+/);
  if (words.some((w) => w.startsWith(queryLower))) return 60;
  if (nameLower.includes(queryLower)) return 40;
  return 0;
}

/**
 * Builds deduplicated autocomplete suggestions combining previously added
 * items and saved custom barcodes, enriched with each item's thumbnail and
 * remembered aisle/spot for the active store.
 */
export function buildItemSuggestions({
  query = "",
  items = [],
  barcodes = [],
  overrides = [],
  storeAisles = [],
  storeId = null,
  limit = 6,
} = {}) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return [];
  const tokens = tokenizeQuery(q);

  const byKey = new Map();

  // Process custom barcodes first (they often have clean brand + image + qty)
  for (const b of barcodes || []) {
    const name = String(b?.product_name || "").trim();
    const key = normalizeItemKey(name);
    if (!key) continue;
    byKey.set(key, {
      key,
      name,
      quantity: b.default_quantity || "",
      note: b.brand || "",
      category_key: b.category_key || categorizeItem(name),
      barcode: b.barcode || null,
      image_url: b.image_url || null,
      spot: "",
      source: "barcode",
      updatedAt: new Date(b.created_at || 0).getTime(),
    });
  }

  // Merge item history (most recent entries fill missing details or keep richer photo)
  const sortedItems = [...(items || [])].sort(
    (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
  );
  for (const item of sortedItems) {
    const name = String(item?.name || "").trim();
    const key = normalizeItemKey(name);
    if (!key) continue;
    const itemTs = new Date(item.created_at || 0).getTime();
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, {
        key,
        name,
        quantity: item.quantity || "",
        note: item.note || "",
        category_key: item.category_key || categorizeItem(name),
        barcode: item.barcode || null,
        image_url: item.image_url || null,
        spot: item.spot || "",
        source: "history",
        updatedAt: itemTs,
      });
    } else {
      byKey.set(key, {
        ...existing,
        image_url: existing.image_url || item.image_url || null,
        spot: existing.spot || item.spot || "",
        quantity: existing.quantity || item.quantity || "",
        note: existing.note || item.note || "",
        barcode: existing.barcode || item.barcode || null,
        updatedAt: Math.max(existing.updatedAt, itemTs),
      });
    }
  }

  const scored = [];
  for (const entry of byKey.values()) {
    const haystack = [entry.name, entry.note, entry.barcode].filter(Boolean).join(" ").toLowerCase();
    if (!tokens.every((t) => haystack.includes(t))) continue;

    const aisle = resolveAisleForItem(entry, storeAisles, overrides, storeId);
    const spot = resolveSpotForItem(entry, overrides, storeId);
    const score = scoreMatch(entry.name.toLowerCase(), q);

    scored.push({
      ...entry,
      aisle,
      spot,
      score,
    });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const aHasImg = a.image_url ? 1 : 0;
    const bHasImg = b.image_url ? 1 : 0;
    if (bHasImg !== aHasImg) return bHasImg - aHasImg;
    return b.updatedAt - a.updatedAt;
  });

  return scored.slice(0, limit);
}
