import { describe, it, expect, vi } from "vitest";
import {
  normalizeBarcode,
  isValidBarcode,
  parseOpenFoodFactsResponse,
  lookupBarcode,
} from "../src/lib/barcode.js";

describe("barcode normalization & validation", () => {
  it("strips spaces and invalid characters", () => {
    expect(normalizeBarcode(" 041498 182342 ")).toBe("041498182342");
    expect(isValidBarcode("041498182342")).toBe(true);
    expect(isValidBarcode("12")).toBe(false);
  });
});

describe("parseOpenFoodFactsResponse", () => {
  it("parses valid OFF v2 payload and maps category tags", () => {
    const payload = {
      status: 1,
      product: {
        product_name: "Organic Whole Milk",
        brands: "Friendly Farms, Aldi",
        quantity: "1 gal",
        categories_tags: ["en:dairies", "en:milks"],
      },
    };
    expect(parseOpenFoodFactsResponse("041498182342", payload)).toEqual({
      barcode: "041498182342",
      product_name: "Organic Whole Milk",
      brand: "Friendly Farms",
      default_quantity: "1 gal",
      category_key: "dairy",
      source: "openfoodfacts",
    });
  });

  it("returns null for not-found status", () => {
    expect(parseOpenFoodFactsResponse("999999999999", { status: 0 })).toBeNull();
  });
});

describe("lookupBarcode", () => {
  it("returns saved household barcode instantly without fetching network", async () => {
    const mockFetch = vi.fn();
    const saved = [
      {
        barcode: "4099100123456",
        product_name: "Specially Selected Brioche Buns",
        brand: "Aldi",
        default_quantity: "6 ct",
        category_key: "bakery",
      },
    ];
    const res = await lookupBarcode("4099100123456", saved, { fetchFn: mockFetch });
    expect(mockFetch).not.toHaveBeenCalled();
    expect(res.status).toBe("found");
    expect(res.source).toBe("saved");
    expect(res.product.product_name).toBe("Specially Selected Brioche Buns");
  });

  it("falls back to Open Food Facts when barcode is not saved locally", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        status: 1,
        product: {
          product_name: "Cheerios",
          brands: "General Mills",
          quantity: "18 oz",
          categories_tags: ["en:breakfast-cereals"],
        },
      }),
    });
    const res = await lookupBarcode("016000275263", [], { fetchFn: mockFetch });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(res.status).toBe("found");
    expect(res.source).toBe("openfoodfacts");
    expect(res.product.category_key).toBe("snacks");
  });
});
