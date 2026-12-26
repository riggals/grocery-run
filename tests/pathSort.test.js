import { describe, it, expect } from "vitest";
import { groupItemsByStorePath, resolveAisleForItem, moveAisle, reverseAisles } from "../src/lib/pathSort.js";
import { STORE_TEMPLATES } from "../src/lib/storeTemplates.js";

function makeStoreAisles(tplKey, storeId) {
  return STORE_TEMPLATES[tplKey].aisles.map((a, idx) => ({
    id: `${storeId}-a${idx}`,
    store_id: storeId,
    name: a.name,
    position: idx,
    color: a.color,
    category_keys: [...a.category_keys],
  }));
}

describe("store walking-path sorting", () => {
  const aldiAisles = makeStoreAisles("aldi", "aldi");
  const costcoAisles = makeStoreAisles("costco", "costco");

  const sampleItems = [
    { id: "1", name: "Paper Towels", category_key: "household", created_at: "2026-12-26T01:00:00Z" },
    { id: "2", name: "Bananas", category_key: "produce", created_at: "2026-12-26T01:01:00Z" },
    { id: "3", name: "Milk", category_key: "dairy", created_at: "2026-12-26T01:02:00Z" },
    { id: "4", name: "Sourdough Bread", category_key: "bakery", created_at: "2026-12-26T01:03:00Z" },
  ];

  it("sorts Aldi with Produce first and Household near the end", () => {
    const groups = groupItemsByStorePath(sampleItems, aldiAisles, [], "aldi");
    expect(groups.map((g) => g.aisle.name)).toEqual([
      "Produce",
      "Bread & Bakery",
      "Dairy & Eggs",
      "Household & Personal Care",
    ]);
  });

  it("re-sorts Costco with Household first and Produce later", () => {
    const groups = groupItemsByStorePath(sampleItems, costcoAisles, [], "costco");
    expect(groups.map((g) => g.aisle.name)).toEqual([
      "Household & Paper Goods",
      "Bakery & Deli",
      "Cold Produce Room",
      "Dairy, Cheese & Eggs",
    ]);
  });

  it("applies per-store custom aisle overrides over default categories", () => {
    const aldiFindsAisle = aldiAisles.find((a) => a.name.includes("Aldi Finds"));
    const overrides = [
      { store_id: "aldi", item_key: "bananas", aisle_id: aldiFindsAisle.id },
    ];
    const resolvedAtAldi = resolveAisleForItem(sampleItems[1], aldiAisles, overrides, "aldi");
    expect(resolvedAtAldi.name).toBe("Aldi Finds (Aisle of Shame)");

    // Override for Aldi must NOT leak into Costco!
    const resolvedAtCostco = resolveAisleForItem(sampleItems[1], costcoAisles, overrides, "costco");
    expect(resolvedAtCostco.name).toBe("Cold Produce Room");
  });
});

describe("reordering and reversing store paths", () => {
  const aisles = [
    { id: "a", name: "Produce", position: 0 },
    { id: "b", name: "Bakery", position: 1 },
    { id: "c", name: "Dairy", position: 2 },
    { id: "d", name: "Frozen", position: 3 },
  ];

  it("moves an aisle cleanly and re-indexes positions", () => {
    const moved = moveAisle(aisles, 3, 1);
    expect(moved.map((a) => a.name)).toEqual(["Produce", "Frozen", "Bakery", "Dairy"]);
    expect(moved.map((a) => a.position)).toEqual([0, 1, 2, 3]);
  });

  it("reverses the walking path cleanly", () => {
    const rev = reverseAisles(aisles);
    expect(rev.map((a) => a.name)).toEqual(["Frozen", "Dairy", "Bakery", "Produce"]);
    expect(rev.map((a) => a.position)).toEqual([0, 1, 2, 3]);
  });
});

describe("item-store area + spot override resolution", () => {
  it("groups items with overridden aisle and remembered spot detail", async () => {
    const { groupItemsByStorePath, resolveSpotForItem } = await import("../src/lib/pathSort.js");
    const aisles = [
      { id: "a-prod", store_id: "aldi", name: "Produce", position: 0, category_keys: ["produce"] },
      { id: "a-dairy", store_id: "aldi", name: "Dairy", position: 1, category_keys: ["dairy"] },
      { id: "a-finds", store_id: "aldi", name: "Aldi Finds", position: 2, category_keys: ["aldi_finds"] },
    ];
    const overrides = [
      { store_id: "aldi", item_key: "maple syrup", aisle_id: "a-finds", spot: "Center aisle, left" },
    ];
    const items = [
      { id: "1", name: "Maple Syrup", category_key: "other", spot: "", created_at: "2026-12-26T10:00:00Z" },
      { id: "2", name: "Apples", category_key: "produce", spot: "Front bin", created_at: "2026-12-26T10:01:00Z" },
    ];

    expect(resolveSpotForItem(items[0], overrides, "aldi")).toBe("Center aisle, left");
    expect(resolveSpotForItem(items[1], overrides, "aldi")).toBe("Front bin");

    const groups = groupItemsByStorePath(items, aisles, overrides, "aldi");
    expect(groups.map((g) => g.aisle.id)).toEqual(["a-prod", "a-finds"]);
    expect(groups[0].items[0].resolved_spot).toBe("Front bin");
    expect(groups[1].items[0].resolved_spot).toBe("Center aisle, left");
  });
});
