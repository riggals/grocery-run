import { describe, expect, it } from "vitest";
import { filterListItems, filterAisles, buildItemSuggestions } from "../src/lib/search.js";

const AISLES = [
  { id: "a1", store_id: "s1", name: "Produce", position: 0, color: "#15614B", category_keys: ["produce"] },
  { id: "a2", store_id: "s1", name: "Dairy & Eggs", position: 1, color: "#0284C7", category_keys: ["dairy"] },
  { id: "a3", store_id: "s1", name: "Frozen Foods", position: 2, color: "#6366F1", category_keys: ["frozen"] },
  { id: "a4", store_id: "s1", name: "Pantry & Pasta", position: 3, color: "#D97706", category_keys: ["pantry"] },
];

const OVERRIDES = [
  { store_id: "s1", item_key: "oat milk", aisle_id: "a2", spot: "Back wall, top shelf" },
];

const ITEMS = [
  { id: "i1", name: "Whole Milk", quantity: "1 gal", note: "Friendly Farms", spot: "Back wall", category_key: "dairy", created_at: "2026-12-20T10:00:00Z" },
  { id: "i2", name: "Bananas", quantity: "1 bunch", note: "Slightly green", spot: "", category_key: "produce", created_at: "2026-12-21T10:00:00Z" },
  { id: "i3", name: "Frozen Peas", quantity: "2 bags", note: "Steamable", spot: "End cap", category_key: "frozen", created_at: "2026-12-22T10:00:00Z" },
  { id: "i4", name: "Oat Milk", quantity: "1 carton", note: "", spot: "", category_key: "dairy", image_url: "https://example.com/oat.jpg", created_at: "2026-12-23T10:00:00Z" },
];

describe("filterListItems", () => {
  it("returns all items when query is empty or whitespace", () => {
    expect(filterListItems(ITEMS, "", AISLES, OVERRIDES, "s1")).toHaveLength(4);
    expect(filterListItems(ITEMS, "   ", AISLES, OVERRIDES, "s1")).toHaveLength(4);
  });

  it("matches by item name", () => {
    expect(filterListItems(ITEMS, "banana", AISLES, OVERRIDES, "s1").map((i) => i.id)).toEqual(["i2"]);
  });

  it("matches by resolved area/aisle name", () => {
    expect(filterListItems(ITEMS, "dairy", AISLES, OVERRIDES, "s1").map((i) => i.id)).toEqual(["i1", "i4"]);
  });

  it("matches by explicit item spot and remembered override spot", () => {
    expect(filterListItems(ITEMS, "end cap", AISLES, OVERRIDES, "s1").map((i) => i.id)).toEqual(["i3"]);
    expect(filterListItems(ITEMS, "top shelf", AISLES, OVERRIDES, "s1").map((i) => i.id)).toEqual(["i4"]);
  });

  it("matches by note and supports multi-token queries", () => {
    expect(filterListItems(ITEMS, "friendly", AISLES, OVERRIDES, "s1").map((i) => i.id)).toEqual(["i1"]);
    expect(filterListItems(ITEMS, "dairy back", AISLES, OVERRIDES, "s1").map((i) => i.id)).toEqual(["i1", "i4"]);
    expect(filterListItems(ITEMS, "produce back", AISLES, OVERRIDES, "s1")).toEqual([]);
  });
});

describe("filterAisles", () => {
  it("returns ordered aisles when query is blank", () => {
    const out = filterAisles([...AISLES].reverse(), "");
    expect(out.map((a) => a.id)).toEqual(["a1", "a2", "a3", "a4"]);
  });

  it("filters aisles by substring match", () => {
    expect(filterAisles(AISLES, "dai").map((a) => a.name)).toEqual(["Dairy & Eggs"]);
    expect(filterAisles(AISLES, "froz").map((a) => a.name)).toEqual(["Frozen Foods"]);
    expect(filterAisles(AISLES, "zzz")).toEqual([]);
  });
});

describe("buildItemSuggestions", () => {
  it("deduplicates past items and saved barcodes and merges image, spot, and aisle", () => {
    const barcodes = [
      {
        barcode: "041498182342",
        product_name: "Oat Milk",
        brand: "Friendly Farms",
        default_quantity: "64 oz",
        category_key: "dairy",
        image_url: "https://images.openfoodfacts.org/oat-front.jpg",
        created_at: "2026-12-19T10:00:00Z",
      },
      {
        barcode: "000111222333",
        product_name: "Milk Chocolate Bar",
        brand: "Moser Roth",
        default_quantity: "1 bar",
        category_key: "snacks",
        image_url: "https://images.openfoodfacts.org/choc.jpg",
        created_at: "2026-12-24T10:00:00Z",
      },
    ];

    const out = buildItemSuggestions({
      query: "milk",
      items: ITEMS,
      barcodes,
      overrides: OVERRIDES,
      storeAisles: AISLES,
      storeId: "s1",
    });

    // Deduped Oat Milk appears once
    const oatMatches = out.filter((s) => s.key === "oat milk");
    expect(oatMatches).toHaveLength(1);
    expect(oatMatches[0].image_url).toBe("https://images.openfoodfacts.org/oat-front.jpg");
    expect(oatMatches[0].aisle.id).toBe("a2");
    expect(oatMatches[0].spot).toBe("Back wall, top shelf");
    expect(oatMatches[0].note).toBe("Friendly Farms");
    expect(oatMatches[0].quantity).toBe("64 oz");

    // Prefix match "Milk Chocolate Bar" ranks above word-prefix "Oat Milk" / "Whole Milk"
    expect(out[0].name).toBe("Milk Chocolate Bar");
    expect(out.map((s) => s.name)).toContain("Whole Milk");
  });

  it("returns empty array when query is blank", () => {
    expect(buildItemSuggestions({ query: "  ", items: ITEMS })).toEqual([]);
  });
});
