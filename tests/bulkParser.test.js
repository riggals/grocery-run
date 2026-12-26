import { describe, it, expect } from "vitest";
import { parseBulkInput, SAMPLE_RECIPE_TEXT } from "../src/lib/bulkParser.js";

describe("parseBulkInput", () => {
  it("parses bulleted and numbered recipe lines with quantities and prep notes", () => {
    const input = `Ingredients:
• 1 lb ground beef
- 2 cans black beans, drained and rinsed
* 1/2 lb cheddar cheese, shredded
1. 2 cloves garlic, minced
2) ½ cup olive oil
[ ] Cilantro`;
    const items = parseBulkInput(input);
    expect(items.map((i) => i.name)).toEqual([
      "Ground beef",
      "Black beans",
      "Cheddar cheese",
      "Garlic",
      "Olive oil",
      "Cilantro",
    ]);
    expect(items[0].quantity).toBe("1 lb");
    expect(items[1].quantity).toBe("2 cans");
    expect(items[1].note).toBe("drained and rinsed");
    expect(items[2].quantity).toBe("1/2 lb");
    expect(items[2].note).toBe("shredded");
    expect(items[3].quantity).toBe("2 cloves");
    expect(items[4].quantity).toBe("1/2 cup");
  });

  it("parses comma-separated lists on a single line", () => {
    const items = parseBulkInput("bananas, 2 gal milk, sourdough bread, eggs");
    expect(items.map((i) => i.name)).toEqual(["Bananas", "Milk", "Sourdough bread", "Eggs"]);
    expect(items[1].quantity).toBe("2 gal");
  });

  it("parses voice input with word numbers and protects phrases containing 'and'", () => {
    const items = parseBulkInput(
      "bananas, two gallons of milk, mac and cheese, half and half, and a loaf of sourdough bread",
      { voice: true }
    );
    expect(items.map((i) => i.name.toLowerCase())).toEqual([
      "bananas",
      "milk",
      "mac and cheese",
      "half and half",
      "sourdough bread",
    ]);
    expect(items[1].quantity).toBe("2 gal");
    expect(items[4].quantity).toBe("1 loaf");
  });

  it("deduplicates repeated items and skips blank/header lines", () => {
    const items = parseBulkInput(`
      Produce:
      Bananas

      • bananas
      - Apples
    `);
    expect(items).toHaveLength(2);
    expect(items[0].name).toBe("Bananas");
    expect(items[1].name).toBe("Apples");
  });

  it("parses the built-in recipe sample cleanly and skips heading lines", () => {
    const items = parseBulkInput(SAMPLE_RECIPE_TEXT);
    expect(items).toHaveLength(9);
    expect(items.some((i) => /ingredients/i.test(i.name))).toBe(false);
    expect(items.some((i) => i.category_key === "meat")).toBe(true);
    expect(items.some((i) => i.category_key === "produce")).toBe(true);
    expect(items.some((i) => i.category_key === "cheese")).toBe(true);
  });

  it("handles empty or whitespace-only input safely", () => {
    expect(parseBulkInput("")).toEqual([]);
    expect(parseBulkInput("   \n  ")).toEqual([]);
  });
});
