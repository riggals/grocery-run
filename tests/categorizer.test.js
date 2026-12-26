import { describe, it, expect } from "vitest";
import { categorizeItem, parseItemInput, normalizeItemKey } from "../src/lib/categorizer.js";

describe("parseItemInput", () => {
  it("parses leading quantity and unit", () => {
    expect(parseItemInput("2 gal Milk")).toEqual({ name: "Milk", quantity: "2 gal" });
    expect(parseItemInput("1 lb ground beef")).toEqual({ name: "ground beef", quantity: "1 lb" });
    expect(parseItemInput("3 cans black beans")).toEqual({ name: "black beans", quantity: "3 cans" });
  });

  it("parses bare leading count", () => {
    expect(parseItemInput("6 apples")).toEqual({ name: "apples", quantity: "6" });
  });

  it("parses trailing x quantity and parenthesized quantity", () => {
    expect(parseItemInput("Bananas x6")).toEqual({ name: "Bananas", quantity: "6" });
    expect(parseItemInput("Milk (2 gal)")).toEqual({ name: "Milk", quantity: "2 gal" });
  });

  it("does not swallow percent or numbered product names", () => {
    expect(parseItemInput("2% milk")).toEqual({ name: "2% milk", quantity: "" });
    expect(parseItemInput("7 up")).toEqual({ name: "7 up", quantity: "" });
  });

  it("handles items without quantities", () => {
    expect(parseItemInput("  paper   towels ")).toEqual({ name: "paper towels", quantity: "" });
    expect(parseItemInput("")).toEqual({ name: "", quantity: "" });
  });
});

describe("categorizeItem", () => {
  it("maps common grocery items to the right category", () => {
    expect(categorizeItem("apples")).toBe("produce");
    expect(categorizeItem("bananas")).toBe("produce");
    expect(categorizeItem("sourdough bread")).toBe("bakery");
    expect(categorizeItem("black beans")).toBe("pantry");
    expect(categorizeItem("tortilla chips")).toBe("snacks");
    expect(categorizeItem("all-purpose flour")).toBe("baking");
    expect(categorizeItem("cold brew coffee")).toBe("beverages");
    expect(categorizeItem("chicken breast")).toBe("meat");
    expect(categorizeItem("cheddar cheese")).toBe("cheese");
    expect(categorizeItem("whole milk")).toBe("dairy");
    expect(categorizeItem("eggs")).toBe("dairy");
    expect(categorizeItem("frozen peas")).toBe("frozen");
    expect(categorizeItem("ice cream")).toBe("frozen");
    expect(categorizeItem("paper towels")).toBe("household");
    expect(categorizeItem("dish soap")).toBe("household");
  });

  it("prioritizes frozen over produce/bakery/meat", () => {
    expect(categorizeItem("frozen broccoli")).toBe("frozen");
    expect(categorizeItem("frozen pizza")).toBe("frozen");
    expect(categorizeItem("apple juice")).toBe("beverages");
    expect(categorizeItem("orange juice")).toBe("beverages");
    expect(categorizeItem("garlic powder")).toBe("baking");
    expect(categorizeItem("chocolate chips")).toBe("baking");
    expect(categorizeItem("almond milk")).toBe("dairy");
  });

  it("falls back to other for unknown items", () => {
    expect(categorizeItem("mystery widget")).toBe("other");
  });
});

describe("normalizeItemKey", () => {
  it("lowercases and strips punctuation", () => {
    expect(normalizeItemKey("  Friendly Farms, Whole Milk! ")).toBe("friendly farms whole milk");
  });
});
