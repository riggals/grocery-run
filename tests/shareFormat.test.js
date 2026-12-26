import { describe, it, expect } from "vitest";
import { formatListAsText } from "../src/lib/shareFormat.js";
import { STORE_TEMPLATES } from "../src/lib/storeTemplates.js";

describe("formatListAsText", () => {
  it("groups unchecked items by store walking path", () => {
    const aldiAisles = STORE_TEMPLATES.aldi.aisles.map((a, idx) => ({
      id: `a${idx}`,
      store_id: "aldi",
      name: a.name,
      position: idx,
      color: a.color,
      category_keys: a.category_keys,
    }));
    const items = [
      { name: "Milk", quantity: "1 gal", category_key: "dairy", checked: false, created_at: "2026-12-26T01:00:00Z" },
      { name: "Bananas", quantity: "1 bunch", category_key: "produce", checked: false, created_at: "2026-12-26T01:01:00Z" },
      { name: "Eggs", quantity: "1 doz", category_key: "dairy", checked: true, created_at: "2026-12-26T01:02:00Z" },
    ];
    const text = formatListAsText({
      listName: "Weekly Groceries",
      storeName: "Aldi",
      items,
      aisles: aldiAisles,
      overrides: [],
      storeId: "aldi",
      includeChecked: false,
    });
    expect(text).toContain("Weekly Groceries (Aldi)");
    expect(text.indexOf("[Produce]")).toBeLessThan(text.indexOf("[Dairy & Eggs]"));
    expect(text).not.toContain("[ ] Eggs");
    expect(text).not.toContain("1 doz");
  });
});
