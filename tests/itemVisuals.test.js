import { describe, it, expect } from "vitest";
import { resolveItemVisual, CATEGORY_VISUAL_THEMES, AVAILABLE_VISUAL_KEYS } from "../src/lib/itemVisuals.js";
import { isLikelyImageFile } from "../src/lib/imageUpload.js";

describe("resolveItemVisual", () => {
  it("matches specific starter grocery items to bespoke illustrations", () => {
    expect(resolveItemVisual({ name: "Bananas", category_key: "produce" }).key).toBe("banana");
    expect(resolveItemVisual({ name: "Sourdough Bread", category_key: "bakery" }).key).toBe("bread");
    expect(resolveItemVisual({ name: "Black Beans", category_key: "pantry" }).key).toBe("beans");
    expect(resolveItemVisual({ name: "Tortilla Chips", category_key: "snacks" }).key).toBe("chips");
    expect(resolveItemVisual({ name: "Chicken Breast", category_key: "meat" }).key).toBe("chicken");
    expect(resolveItemVisual({ name: "Whole Milk", category_key: "dairy" }).key).toBe("milk");
    expect(resolveItemVisual({ name: "Large Eggs", category_key: "dairy" }).key).toBe("egg");
    expect(resolveItemVisual({ name: "Frozen Berries", category_key: "frozen" }).key).toBe("frozen_berries");
  });

  it("matches frozen foods ahead of produce keywords", () => {
    expect(resolveItemVisual("Frozen Peas").key).toBe("frozen");
    expect(resolveItemVisual("Frozen Strawberries").key).toBe("frozen_berries");
    expect(resolveItemVisual("Ice Cream").key).toBe("frozen");
  });

  it("matches additional common staples accurately", () => {
    expect(resolveItemVisual("Fresh Salmon Fillet").key).toBe("fish");
    expect(resolveItemVisual("Avocados").key).toBe("avocado");
    expect(resolveItemVisual("Sharp Cheddar Cheese").key).toBe("cheese");
    expect(resolveItemVisual("Greek Yogurt").key).toBe("yogurt");
    expect(resolveItemVisual("Ground Coffee").key).toBe("coffee");
    expect(resolveItemVisual("Sparkling Water").key).toBe("drink");
    expect(resolveItemVisual("Paper Towels").key).toBe("paper");
    expect(resolveItemVisual("Dish Soap").key).toBe("cleaning");
    expect(resolveItemVisual("Olive Oil").key).toBe("oil");
    expect(resolveItemVisual("Spaghetti").key).toBe("pasta");
    expect(resolveItemVisual("Pepperoni Pizza").key).toBe("pizza");
    expect(resolveItemVisual("Apple Juice").key).toBe("drink");
    expect(resolveItemVisual("Chicken Broth").key).toBe("beans");
    expect(resolveItemVisual("Tomato Sauce").key).toBe("beans");
    expect(resolveItemVisual("Peanut Butter").key).toBe("cereal");
    expect(resolveItemVisual("Eggplant").key).toBe("veggie");
    expect(resolveItemVisual("Ground Beef").key).toBe("beef");
  });

  it("falls back cleanly by category when no specific term matches", () => {
    expect(resolveItemVisual({ name: "Mystery Item", category_key: "produce" }).key).toBe("veggie");
    expect(resolveItemVisual({ name: "Mystery Item", category_key: "bakery" }).key).toBe("bread");
    expect(resolveItemVisual({ name: "Mystery Item", category_key: "dairy" }).key).toBe("milk");
    expect(resolveItemVisual({ name: "Mystery Item", category_key: "frozen" }).key).toBe("frozen");
    expect(resolveItemVisual({ name: "Mystery Item", category_key: "household" }).key).toBe("cleaning");
    expect(resolveItemVisual({ name: "Mystery Item", category_key: "aldi_finds" }).key).toBe("seasonal");
    expect(resolveItemVisual({ name: "Mystery Item", category_key: "other" }).key).toBe("generic");
  });

  it("returns valid theme colors and labels for every visual", () => {
    const samples = [
      "Bananas", "Milk", "Eggs", "Bread", "Chicken", "Chips", "Beans",
      "Frozen Peas", "Coffee", "Paper Towels", "Unknown Thing", "",
    ];
    for (const s of samples) {
      const v = resolveItemVisual(s);
      expect(v.key).toBeTruthy();
      expect(AVAILABLE_VISUAL_KEYS).toContain(v.key);
      expect(v.bg).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(v.border).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(v.accent).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(v.label).toBeTruthy();
    }
    expect(Object.keys(CATEGORY_VISUAL_THEMES).length).toBeGreaterThanOrEqual(12);
  });

  it("handles iOS Safari empty MIME type edge cases in isLikelyImageFile", () => {
    expect(isLikelyImageFile({ type: "image/jpeg", name: "photo.jpg" })).toBe(true);
    expect(isLikelyImageFile({ type: "image/heic", name: "IMG_1234.HEIC" })).toBe(true);
    expect(isLikelyImageFile({ type: "", name: "IMG_1234.HEIC" })).toBe(true);
    expect(isLikelyImageFile({ type: "", name: "capture.png" })).toBe(true);
    expect(isLikelyImageFile({ type: "application/pdf", name: "receipt.pdf" })).toBe(false);
    expect(isLikelyImageFile(null)).toBe(false);
  });
});
