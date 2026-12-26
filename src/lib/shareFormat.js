import { groupItemsByStorePath } from "./pathSort.js";
import { calculateCartTotals, formatPrice, getItemLineTotal } from "./price.js";

export function formatListAsText({ listName, storeName, items, aisles, overrides, storeId, includeChecked = false }) {
  const filtered = (items || []).filter((item) => includeChecked || !item.checked);
  const header = `${listName || "Grocery List"} (${storeName || "Store"})`;

  if (filtered.length === 0) {
    return `${header}\n— All items checked off!`;
  }

  const groups = groupItemsByStorePath(filtered, aisles, overrides, storeId);
  const lines = [header, ""];

  for (const group of groups) {
    lines.push(`[${group.aisle.name}]`);
    for (const item of group.items) {
      const check = item.checked ? "[x]" : "[ ]";
      const qty = item.quantity ? ` (${item.quantity})` : "";
      const lineTotal = getItemLineTotal(item);
      const priceTag = lineTotal !== null ? ` · ${formatPrice(lineTotal)}` : "";
      const note = item.note ? ` — ${item.note}` : "";
      lines.push(`${check} ${item.name}${qty}${priceTag}${note}`);
    }
    lines.push("");
  }

  const totals = calculateCartTotals(filtered);
  if (totals.hasAnyPrices) {
    lines.push(`Estimated total: ${formatPrice(totals.estimatedTotal)}`);
  }

  return lines.join("\n").trim();
}
