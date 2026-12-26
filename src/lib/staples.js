import { categorizeItem, normalizeItemKey } from "./categorizer.js";
import { resolveAisleForItem, resolveSpotForItem } from "./pathSort.js";
import { resolvePriceForItem } from "./price.js";

export const DEFAULT_STAPLES = [
  { name: "Whole Milk", quantity: "1 gal", category_key: "dairy" },
  { name: "Large Eggs", quantity: "1 dozen", category_key: "dairy" },
  { name: "Bananas", quantity: "1 bunch", category_key: "produce" },
  { name: "Sourdough Bread", quantity: "1 loaf", category_key: "bakery" },
  { name: "Chicken Breast", quantity: "2 lb", category_key: "meat" },
  { name: "Greek Yogurt", quantity: "1 tub", category_key: "dairy" },
  { name: "Baby Spinach", quantity: "1 bag", category_key: "produce" },
  { name: "Butter", quantity: "1 pack", category_key: "dairy" },
  { name: "Ground Coffee", quantity: "1 bag", category_key: "beverages" },
  { name: "Tortilla Chips", quantity: "1 bag", category_key: "snacks" },
  { name: "Black Beans", quantity: "2 cans", category_key: "pantry" },
  { name: "Paper Towels", quantity: "1 pack", category_key: "household" },
];

export function buildStaplesCatalog({
  items = [],
  activeListItems = [],
  customStaples = [],
  overrides = [],
  storeAisles = [],
  storeId = null,
}) {
  const byKey = new Map();

  // Map active list items for quick on-list state
  const activeByKey = new Map();
  for (const it of activeListItems) {
    const key = normalizeItemKey(it.name);
    if (!key) continue;
    // Prefer unchecked item if duplicates exist
    const existing = activeByKey.get(key);
    if (!existing || (existing.checked && !it.checked)) {
      activeByKey.set(key, it);
    }
  }

  function upsertEntry(entry, isUserStarred = false) {
    const key = normalizeItemKey(entry?.name);
    if (!key) return;
    const prev = byKey.get(key);
    const merged = {
      key,
      name: prev?.name || entry.name,
      quantity: entry.quantity || prev?.quantity || "",
      category_key: entry.category_key || prev?.category_key || categorizeItem(entry.name),
      image_url: entry.image_url || prev?.image_url || null,
      spot: entry.spot || prev?.spot || "",
      price: entry.price ?? prev?.price ?? null,
      isUserStarred: Boolean(prev?.isUserStarred || isUserStarred),
    };
    byKey.set(key, merged);
  }

  // 1. User-starred items on any list
  for (const it of items) {
    if (it.is_staple) upsertEntry(it, true);
  }

  // 2. Saved local custom staples (survive clearing items)
  for (const cs of customStaples) {
    upsertEntry(cs, true);
  }

  // 3. Curated everyday household defaults
  for (const def of DEFAULT_STAPLES) {
    upsertEntry(def, false);
  }

  // Enrich with active list status + store-resolved aisle/spot/price
  const catalog = [];
  for (const entry of byKey.values()) {
    const active = activeByKey.get(entry.key) || null;
    const aisle = resolveAisleForItem(
      { name: entry.name, category_key: entry.category_key },
      storeAisles,
      overrides,
      storeId
    );
    const spot = active?.spot || resolveSpotForItem({ name: entry.name, spot: entry.spot }, overrides, storeId);
    const price = active?.price ?? resolvePriceForItem({ name: entry.name, price: entry.price }, overrides, storeId);

    catalog.push({
      ...entry,
      image_url: active?.image_url || entry.image_url || null,
      onList: Boolean(active),
      checked: Boolean(active?.checked),
      listItemId: active?.id || null,
      aisle,
      spot,
      price,
    });
  }

  // Sort: user-starred first, then on-list, then alphabetical
  catalog.sort((a, b) => {
    if (a.isUserStarred !== b.isUserStarred) return a.isUserStarred ? -1 : 1;
    if (a.onList !== b.onList) return a.onList ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return catalog;
}
