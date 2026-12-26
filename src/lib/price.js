import { normalizeItemKey } from "./categorizer.js";

export const MAX_ITEM_PRICE = 9999.99;

const COUNT_UNITS = /^(?:can|cans|jar|jars|box|boxes|bag|bags|loaf|loaves|bunch|bunches|pack|packs|bottle|bottles|carton|cartons|container|containers|roll|rolls|bar|bars|head|heads|ea|each)$/i;

export function parsePriceInput(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || raw < 0 || raw > MAX_ITEM_PRICE) return null;
    return Math.round(raw * 100) / 100;
  }
  const cleaned = String(raw).trim().replace(/[$,\s]/g, "");
  if (!cleaned) return null;
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0 || num > MAX_ITEM_PRICE) return null;
  return Math.round(num * 100) / 100;
}

export function formatPrice(amount) {
  const num = parsePriceInput(amount);
  if (num === null) return "";
  return `$${num.toFixed(2)}`;
}

export function parseCountMultiplier(quantity) {
  const raw = String(quantity || "").trim();
  if (!raw) return 1;

  // "x3" or "×3"
  const xLead = raw.match(/^[x×]\s*(\d+)$/i);
  if (xLead) {
    const n = Number(xLead[1]);
    return n >= 1 && n <= 99 ? n : 1;
  }

  // "2" (pure positive integer count)
  if (/^\d+$/.test(raw)) {
    const n = Number(raw);
    return n >= 1 && n <= 99 ? n : 1;
  }

  // "2 cans", "3 boxes", "2 bags" (integer + countable container word)
  const countUnit = raw.match(/^(\d+)\s+([a-z]+)$/i);
  if (countUnit && COUNT_UNITS.test(countUnit[2])) {
    const n = Number(countUnit[1]);
    return n >= 1 && n <= 99 ? n : 1;
  }

  return 1;
}

export function getItemLineTotal(item) {
  const unitPrice = parsePriceInput(item?.price);
  if (unitPrice === null) return null;
  const multiplier = parseCountMultiplier(item?.quantity);
  return Math.round(unitPrice * multiplier * 100) / 100;
}

export function calculateCartTotals(items) {
  const list = items || [];
  let pricedCount = 0;
  let inCartCents = 0;
  let remainingCents = 0;

  for (const item of list) {
    const line = getItemLineTotal(item);
    if (line === null) continue;
    pricedCount += 1;
    const cents = Math.round(line * 100);
    if (item.checked) inCartCents += cents;
    else remainingCents += cents;
  }

  const inCartTotal = inCartCents / 100;
  const remainingTotal = remainingCents / 100;
  const estimatedTotal = (inCartCents + remainingCents) / 100;

  return {
    hasAnyPrices: pricedCount > 0,
    pricedCount,
    totalCount: list.length,
    inCartTotal,
    remainingTotal,
    estimatedTotal,
  };
}

export function resolvePriceForItem(item, overrides, storeId) {
  const explicit = parsePriceInput(item?.price);
  if (explicit !== null) return explicit;
  const key = normalizeItemKey(item?.name);
  if (!key || !overrides || overrides.length === 0) return null;
  const match = overrides.find(
    (o) =>
      (!storeId || o.store_id === storeId) &&
      normalizeItemKey(o.item_key) === key &&
      parsePriceInput(o.price) !== null
  );
  return match ? parsePriceInput(match.price) : null;
}

export function stepQuantity(raw, delta) {
  const trimmed = String(raw || "").trim();
  const dir = delta >= 0 ? 1 : -1;

  if (!trimmed) {
    return dir > 0 ? "2" : "1";
  }

  const lead = trimmed.match(/^(\d+(?:\.\d+)?)(\s*.*)$/);
  if (lead) {
    const current = Number(lead[1]);
    const suffix = lead[2] || "";
    const step = Number.isInteger(current) ? 1 : 0.5;
    const next = Math.max(step, Math.round((current + dir * step) * 100) / 100);
    return `${next}${suffix}`;
  }

  return trimmed;
}
