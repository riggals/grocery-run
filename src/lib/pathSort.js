import { normalizeItemKey, categorizeItem } from "./categorizer.js";

const NAME_MATCH_KEYWORDS = {
  produce: ["produce", "fruit", "veg", "salad"],
  bakery: ["bread", "bakery", "deli & bakery"],
  pantry: ["pantry", "canned", "pasta", "dry goods"],
  snacks: ["snack", "cereal", "chip"],
  baking: ["baking", "spice"],
  beverages: ["beverage", "drink", "soda", "coffee"],
  meat: ["meat", "poultry", "seafood", "deli"],
  cheese: ["cheese", "refrigerated"],
  dairy: ["dairy", "egg", "milk"],
  frozen: ["frozen", "freezer"],
  household: ["household", "paper", "personal", "pharmacy", "clean"],
  aldi_finds: ["aldi find", "seasonal", "bullseye", "front wall", "shame"],
  other: ["checkout", "other", "misc"],
};

export function sortAisles(aisles) {
  return [...(aisles || [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
}

export function resolveOverrideForItem(item, overrides, storeId) {
  const itemKey = normalizeItemKey(item?.name);
  if (!itemKey || !overrides || overrides.length === 0) return null;
  return (
    overrides.find(
      (o) =>
        (!storeId || o.store_id === storeId) &&
        normalizeItemKey(o.item_key) === itemKey
    ) || null
  );
}

export function resolveSpotForItem(item, overrides, storeId) {
  const explicit = String(item?.spot || "").trim();
  if (explicit) return explicit;
  const override = resolveOverrideForItem(item, overrides, storeId);
  return String(override?.spot || "").trim();
}

export function resolveAisleForItem(item, storeAisles, overrides, storeId) {
  const ordered = sortAisles(storeAisles);
  if (ordered.length === 0) return null;

  // 1. Check explicit per-store override (item_store_aisles)
  const match = resolveOverrideForItem(item, overrides, storeId);
  if (match) {
    const overriddenAisle = ordered.find((a) => a.id === match.aisle_id);
    if (overriddenAisle) return overriddenAisle;
  }

  // 2. Match via aisle.category_keys
  const cat = item?.category_key || categorizeItem(item?.name);
  const byCategoryKey = ordered.find(
    (a) => Array.isArray(a.category_keys) && a.category_keys.includes(cat)
  );
  if (byCategoryKey) return byCategoryKey;

  // 3. Fallback: match by aisle name keywords
  const hints = NAME_MATCH_KEYWORDS[cat] || [];
  if (hints.length > 0) {
    const byName = ordered.find((a) => {
      const lower = String(a.name || "").toLowerCase();
      return hints.some((h) => lower.includes(h));
    });
    if (byName) return byName;
  }

  // 4. Fallback: explicit "other" / "checkout" aisle or last aisle
  const fallbackOther = ordered.find((a) =>
    /checkout|other|misc/i.test(String(a.name || ""))
  );
  return fallbackOther || ordered[ordered.length - 1];
}

export function groupItemsByStorePath(items, storeAisles, overrides, storeId) {
  const ordered = sortAisles(storeAisles);
  const groups = new Map();

  for (const aisle of ordered) {
    groups.set(aisle.id, { aisle, items: [] });
  }

  let unmapped = null;

  for (const item of items || []) {
    const aisle = resolveAisleForItem(item, ordered, overrides, storeId);
    const resolvedSpot = resolveSpotForItem(item, overrides, storeId);
    if (aisle && groups.has(aisle.id)) {
      groups.get(aisle.id).items.push({
        ...item,
        resolved_aisle_id: aisle.id,
        resolved_spot: resolvedSpot,
      });
    } else {
      if (!unmapped) {
        unmapped = {
          aisle: { id: "__other__", name: "Other", position: 9999, color: "#64748B", category_keys: ["other"] },
          items: [],
        };
      }
      unmapped.items.push({
        ...item,
        resolved_aisle_id: "__other__",
        resolved_spot: resolvedSpot,
      });
    }
  }

  const result = [];
  for (const group of groups.values()) {
    if (group.items.length > 0) {
      group.items.sort((a, b) => {
        const ta = new Date(a.created_at || 0).getTime();
        const tb = new Date(b.created_at || 0).getTime();
        return ta - tb;
      });
      result.push(group);
    }
  }
  if (unmapped && unmapped.items.length > 0) {
    result.push(unmapped);
  }
  return result;
}

export function moveAisle(aisles, fromIndex, toIndex) {
  const list = sortAisles(aisles);
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= list.length ||
    toIndex >= list.length ||
    fromIndex === toIndex
  ) {
    return list;
  }
  const copy = [...list];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy.map((aisle, idx) => ({ ...aisle, position: idx }));
}

export function reverseAisles(aisles) {
  const list = sortAisles(aisles).reverse();
  return list.map((aisle, idx) => ({ ...aisle, position: idx }));
}

export function guessCategoryForAisle(aisle) {
  if (Array.isArray(aisle?.category_keys) && aisle.category_keys.length > 0) {
    return aisle.category_keys[0];
  }
  const lower = String(aisle?.name || "").toLowerCase();
  for (const [cat, hints] of Object.entries(NAME_MATCH_KEYWORDS)) {
    if (hints.some((h) => lower.includes(h))) return cat;
  }
  return "other";
}
