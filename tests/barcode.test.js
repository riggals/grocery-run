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
      image_url: null,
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

describe("Open Food Facts image extraction", () => {
  it("prefers image_front_small_url, falls back to image_small_url then image_url, and upgrades http", async () => {
    const { extractOpenFoodFactsImage, parseOpenFoodFactsResponse, lookupBarcode } = await import("../src/lib/barcode.js");

    expect(
      extractOpenFoodFactsImage({
        image_front_small_url: "https://images.openfoodfacts.org/front.jpg",
        image_small_url: "https://images.openfoodfacts.org/small.jpg",
        image_url: "https://images.openfoodfacts.org/full.jpg",
      })
    ).toBe("https://images.openfoodfacts.org/front.jpg");

    expect(
      extractOpenFoodFactsImage({
        image_small_url: "http://images.openfoodfacts.org/small.jpg",
        image_url: "https://images.openfoodfacts.org/full.jpg",
      })
    ).toBe("https://images.openfoodfacts.org/small.jpg");

    expect(
      extractOpenFoodFactsImage({
        image_url: "https://images.openfoodfacts.org/full.jpg",
      })
    ).toBe("https://images.openfoodfacts.org/full.jpg");

    expect(extractOpenFoodFactsImage({ image_url: "javascript:alert(1)" })).toBeNull();

    const parsed = parseOpenFoodFactsResponse("012345678905", {
      status: 1,
      product: {
        product_name: "Organic Whole Milk",
        brands: "Horizon",
        quantity: "1 gal",
        categories_tags: ["en:milks"],
        image_front_small_url: "https://images.openfoodfacts.org/milk.jpg",
      },
    });
    expect(parsed.image_url).toBe("https://images.openfoodfacts.org/milk.jpg");

    let fetchedUrl = "";
    await lookupBarcode("012345678905", [], {
      fetchFn: async (url) => {
        fetchedUrl = url;
        return { ok: false };
      },
    });
    expect(fetchedUrl).toContain("image_front_small_url");
    expect(fetchedUrl).toContain("image_small_url");
    expect(fetchedUrl).toContain("image_url");
  });

  it("returns saved barcode image_url without network fetch", async () => {
    const { lookupBarcode } = await import("../src/lib/barcode.js");
    const res = await lookupBarcode("041498182342", [
      {
        barcode: "041498182342",
        product_name: "Friendly Farms Milk",
        image_url: "https://example.com/ff-milk.jpg",
      },
    ]);
    expect(res.status).toBe("found");
    expect(res.source).toBe("saved");
    expect(res.product.image_url).toBe("https://example.com/ff-milk.jpg");
  });
});
