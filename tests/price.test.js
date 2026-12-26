import { describe, it, expect } from "vitest";
import {
  parsePriceInput,
  formatPrice,
  parseCountMultiplier,
  getItemLineTotal,
  calculateCartTotals,
  resolvePriceForItem,
  stepQuantity,
} from "../src/lib/price.js";

describe("price helpers", () => {
  it("parses valid prices and rejects invalid or out-of-range inputs", () => {
    expect(parsePriceInput("$3.49")).toBe(3.49);
    expect(parsePriceInput(" 12.5 ")).toBe(12.5);
    expect(parsePriceInput(0)).toBe(0);
    expect(parsePriceInput("")).toBeNull();
    expect(parsePriceInput(null)).toBeNull();
    expect(parsePriceInput("-2.00")).toBeNull();
    expect(parsePriceInput("abc")).toBeNull();
    expect(parsePriceInput("10000.00")).toBeNull();
  });

  it("formats currency cleanly", () => {
    expect(formatPrice(3.5)).toBe("$3.50");
    expect(formatPrice(0)).toBe("$0.00");
    expect(formatPrice(null)).toBe("");
  });

  it("multiplies only safe countable units and avoids multiplying weight/volume", () => {
    expect(parseCountMultiplier("2 cans")).toBe(2);
    expect(parseCountMultiplier("3")).toBe(3);
    expect(parseCountMultiplier("x4")).toBe(4);
    expect(parseCountMultiplier("2 lb")).toBe(1);
    expect(parseCountMultiplier("16 oz")).toBe(1);
    expect(parseCountMultiplier("1 gal")).toBe(1);
    expect(parseCountMultiplier("")).toBe(1);
  });

  it("calculates item line total and overall cart totals accurately", () => {
    const items = [
      { id: "1", name: "Black Beans", quantity: "2 cans", price: 0.89, checked: false },
      { id: "2", name: "Whole Milk", quantity: "1 gal", price: 3.29, checked: true },
      { id: "3", name: "Chicken Breast", quantity: "2 lb", price: 8.99, checked: true },
      { id: "4", name: "Napkins", quantity: "1 pack", price: null, checked: false },
    ];
    expect(getItemLineTotal(items[0])).toBe(1.78);
    expect(getItemLineTotal(items[2])).toBe(8.99);
    expect(getItemLineTotal(items[3])).toBeNull();

    const totals = calculateCartTotals(items);
    expect(totals.hasAnyPrices).toBe(true);
    expect(totals.pricedCount).toBe(3);
    expect(totals.inCartTotal).toBe(12.28);
    expect(totals.remainingTotal).toBe(1.78);
    expect(totals.estimatedTotal).toBe(14.06);
  });

  it("handles lists with no prices cleanly", () => {
    const totals = calculateCartTotals([{ id: "1", name: "Apples", checked: false }]);
    expect(totals.hasAnyPrices).toBe(false);
    expect(totals.estimatedTotal).toBe(0);
  });

  it("resolves remembered per-store prices when item has no explicit price", () => {
    const overrides = [{ store_id: "aldi", item_key: "whole milk", aisle_id: "a1", price: 3.19 }];
    expect(resolvePriceForItem({ name: "Whole Milk", price: null }, overrides, "aldi")).toBe(3.19);
    expect(resolvePriceForItem({ name: "Whole Milk", price: 3.49 }, overrides, "aldi")).toBe(3.49);
    expect(resolvePriceForItem({ name: "Whole Milk", price: null }, overrides, "costco")).toBeNull();
  });

  it("steps numeric quantities smoothly", () => {
    expect(stepQuantity("", 1)).toBe("2");
    expect(stepQuantity("2", 1)).toBe("3");
    expect(stepQuantity("2 cans", 1)).toBe("3 cans");
    expect(stepQuantity("1 bunch", -1)).toBe("1 bunch");
    expect(stepQuantity("1.5 lb", 1)).toBe("2 lb");
    expect(stepQuantity("Family pack", 1)).toBe("Family pack");
  });
});
