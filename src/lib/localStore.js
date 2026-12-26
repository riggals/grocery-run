import { STORE_TEMPLATES, SAMPLE_STARTER_ITEMS } from "./storeTemplates.js";

const STORAGE_KEY = "groceryrun_local_v1";

function uid() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "id-" + Math.random().toString(36).slice(2) + "-" + Date.now().toString(36);
}

export function createSeedState() {
  const stores = [];
  const aisles = [];
  let defaultStoreId = null;

  for (const tpl of Object.values(STORE_TEMPLATES)) {
    const storeId = uid();
    if (tpl.is_default) defaultStoreId = storeId;
    stores.push({
      id: storeId,
      name: tpl.name,
      icon: tpl.icon,
      is_default: !!tpl.is_default,
      created_at: new Date().toISOString(),
    });
    tpl.aisles.forEach((a, position) => {
      aisles.push({
        id: uid(),
        store_id: storeId,
        name: a.name,
        position,
        color: a.color,
        category_keys: [...a.category_keys],
      });
    });
  }

  const listId = uid();
  const lists = [
    {
      id: listId,
      name: "Weekly Groceries",
      default_store_id: defaultStoreId,
      created_at: new Date().toISOString(),
    },
  ];

  const baseTime = Date.now() - SAMPLE_STARTER_ITEMS.length * 1000;
  const items = SAMPLE_STARTER_ITEMS.map((sample, idx) => ({
    id: uid(),
    list_id: listId,
    name: sample.name,
    quantity: sample.quantity,
    note: sample.note,
    category_key: sample.category_key,
    barcode: null,
    spot: "",
    image_url: null,
    price: sample.price ?? null,
    is_staple: Boolean(sample.is_staple),
    checked: false,
    checked_at: null,
    created_at: new Date(baseTime + idx * 1000).toISOString(),
  }));

  return {
    version: 1,
    stores,
    aisles,
    lists,
    items,
    overrides: [],
    barcodes: [],
    staples: [],
    activeListId: listId,
    activeStoreId: defaultStoreId,
  };
}

export function loadLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedState();
      saveLocalState(seed);
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.stores) || parsed.stores.length === 0) {
      const seed = createSeedState();
      saveLocalState(seed);
      return seed;
    }
    return {
      version: 1,
      stores: parsed.stores || [],
      aisles: parsed.aisles || [],
      lists: parsed.lists || [],
      items: parsed.items || [],
      overrides: parsed.overrides || [],
      barcodes: parsed.barcodes || [],
      staples: parsed.staples || [],
      activeListId: parsed.activeListId || parsed.lists?.[0]?.id || null,
      activeStoreId: parsed.activeStoreId || parsed.stores?.find((s) => s.is_default)?.id || parsed.stores?.[0]?.id || null,
    };
  } catch {
    return createSeedState();
  }
}

export function saveLocalState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearLocalState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export { uid };
