import { describe, it, expect } from "vitest";
import { buildStaplesCatalog, DEFAULT_STAPLES } from "../src/lib/staples.js";

describe("buildStaplesCatalog", () => {
  const aisles = [
    { id: "a1", name: "Produce", position: 0, color: "#16A34A", category_keys: ["produce"] },
    { id: "a2", name: "Dairy & Eggs", position: 1, color: "#2563EB", category_keys: ["dairy"] },
  ];

  it("includes all default staples and annotates active list status", () => {
    const catalog = buildStaplesCatalog({
      items: [],
      activeListItems: [
        { id: "it1", name: "Whole Milk", quantity: "1 gal", price: 3.29, checked: false, is_staple: true },
      ],
      customStaples: [],
      overrides: [{ store_id: "s1", item_key: "bananas", aisle_id: "a1", spot: "Front table", price: 1.39 }],
      storeAisles: aisles,
      storeId: "s1",
    });

    expect(catalog.length).toBe(DEFAULT_STAPLES.length);
    const milk = catalog.find((c) => c.key === "whole milk");
    expect(milk.onList).toBe(true);
    expect(milk.listItemId).toBe("it1");
    expect(milk.price).toBe(3.29);

    const bananas = catalog.find((c) => c.key === "bananas");
    expect(bananas.onList).toBe(false);
    expect(bananas.aisle.id).toBe("a1");
    expect(bananas.spot).toBe("Front table");
    expect(bananas.price).toBe(1.39);
  });

  it("merges user-starred custom staples ahead of defaults", () => {
    const catalog = buildStaplesCatalog({
      items: [],
      activeListItems: [],
      customStaples: [{ name: "Avocados", quantity: "3", category_key: "produce", price: 2.99 }],
      overrides: [],
      storeAisles: aisles,
      storeId: "s1",
    });

    expect(catalog[0].name).toBe("Avocados");
    expect(catalog[0].isUserStarred).toBe(true);
    expect(catalog.length).toBe(DEFAULT_STAPLES.length + 1);
  });
});
