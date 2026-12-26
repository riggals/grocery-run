import { describe, expect, it } from "vitest";
import {
  DRAG_START_THRESHOLD_PX,
  SWIPE_TRIGGER_PX,
  clampSwipeOffset,
  computeAisleInsertionIndex,
  computeAutoScrollDelta,
  detectSwipeAxis,
  expandAisleInSet,
  getQuickDropAisles,
  hasExceededDragThreshold,
  insertionToMoveIndex,
  isValidDropTarget,
  resolveDropAisleFromElements,
  resolveSwipeAction,
  toggleCollapsedSet,
} from "../src/lib/interactions.js";

describe("drag and drop helpers", () => {
  it("activates drag only past threshold", () => {
    expect(hasExceededDragThreshold(0, 0)).toBe(false);
    expect(hasExceededDragThreshold(2, 2)).toBe(false);
    expect(hasExceededDragThreshold(DRAG_START_THRESHOLD_PX, 0)).toBe(true);
    expect(hasExceededDragThreshold(0, 5)).toBe(true);
  });

  it("computes auto-scroll delta near top and bottom edges", () => {
    expect(computeAutoScrollDelta(400, 844)).toBe(0);
    expect(computeAutoScrollDelta(80, 844)).toBeLessThan(0);
    expect(computeAutoScrollDelta(20, 844)).toBeLessThan(computeAutoScrollDelta(120, 844));
    expect(computeAutoScrollDelta(750, 844)).toBeGreaterThan(0);
    expect(computeAutoScrollDelta(830, 844)).toBeGreaterThan(computeAutoScrollDelta(700, 844));
  });

  it("resolves drop aisle target from hit-test element stack", () => {
    const stack = [
      { dataset: {} },
      { dataset: { dropAisleId: "aisle-dairy", dropPill: "true" } },
      { dataset: { dropAisleId: "aisle-produce" } },
    ];
    expect(resolveDropAisleFromElements(stack)).toEqual({
      aisleId: "aisle-dairy",
      isQuickPill: true,
    });

    const fallbackStack = [
      { getAttribute: (name) => (name === "data-drop-aisle-id" ? "aisle-bakery" : null) },
    ];
    expect(resolveDropAisleFromElements(fallbackStack)).toEqual({
      aisleId: "aisle-bakery",
      isQuickPill: false,
    });

    expect(resolveDropAisleFromElements([{ dataset: {} }])).toBeNull();
  });

  it("validates drop targets properly", () => {
    expect(isValidDropTarget("a2", "a1")).toBe(true);
    expect(isValidDropTarget("a1", "a1")).toBe(false);
    expect(isValidDropTarget("__other__", "a1")).toBe(false);
    expect(isValidDropTarget(null, "a1")).toBe(false);
  });

  it("builds quick-drop aisles excluding source in walking-path order", () => {
    const aisles = [
      { id: "b", name: "Dairy", position: 1 },
      { id: "a", name: "Produce", position: 0 },
      { id: "c", name: "Frozen", position: 2 },
    ];
    const counts = new Map([
      ["a", 2],
      ["c", 1],
    ]);
    const list = getQuickDropAisles(aisles, "a", counts);
    expect(list.map((x) => x.id)).toEqual(["b", "c"]);
    expect(list[0]).toMatchObject({ stepNumber: 2, itemCount: 0 });
    expect(list[1]).toMatchObject({ stepNumber: 3, itemCount: 1 });
  });
});

describe("aisle path reordering math", () => {
  const rects = [
    { top: 100, height: 60 }, // mid 130
    { top: 168, height: 60 }, // mid 198
    { top: 236, height: 60 }, // mid 266
  ];

  it("finds insertion slot from row midpoints", () => {
    expect(computeAisleInsertionIndex(rects, 90)).toBe(0);
    expect(computeAisleInsertionIndex(rects, 129)).toBe(0);
    expect(computeAisleInsertionIndex(rects, 131)).toBe(1);
    expect(computeAisleInsertionIndex(rects, 200)).toBe(2);
    expect(computeAisleInsertionIndex(rects, 300)).toBe(3);
  });

  it("converts insertion slots to moveAisle target indexes accurately", () => {
    // Drag index 0 down past row 1 (slot 2) -> lands at index 1
    expect(insertionToMoveIndex(0, 2, 3)).toBe(1);
    // Drag index 0 to very bottom (slot 3) -> lands at index 2
    expect(insertionToMoveIndex(0, 3, 3)).toBe(2);
    // Drag index 0 above row 0 (slot 0) or row 1 (slot 1) -> stays 0
    expect(insertionToMoveIndex(0, 0, 3)).toBe(0);
    expect(insertionToMoveIndex(0, 1, 3)).toBe(0);
    // Drag index 2 above row 0 (slot 0) -> lands at index 0
    expect(insertionToMoveIndex(2, 0, 3)).toBe(0);
    // Drag index 2 above row 1 (slot 1) -> lands at index 1
    expect(insertionToMoveIndex(2, 1, 3)).toBe(1);
    // Drag index 2 below itself (slot 3) -> stays 2
    expect(insertionToMoveIndex(2, 3, 3)).toBe(2);
  });
});

describe("swipe gesture helpers", () => {
  it("never hijacks vertical scrolling", () => {
    expect(detectSwipeAxis(2, 5)).toBeNull();
    expect(detectSwipeAxis(6, 20)).toBe("vertical");
    expect(detectSwipeAxis(16, 18)).toBe("vertical");
    expect(detectSwipeAxis(18, 16)).toBeNull();
    expect(detectSwipeAxis(15, 14)).toBeNull();
  });

  it("locks horizontal only on clear horizontal intent", () => {
    expect(detectSwipeAxis(24, 5)).toBe("horizontal");
    expect(detectSwipeAxis(-28, 10)).toBe("horizontal");
    expect(detectSwipeAxis(24, 18)).toBeNull();
  });

  it("clamps offset with rubber-band resistance beyond trigger", () => {
    expect(clampSwipeOffset(40)).toBe(40);
    expect(clampSwipeOffset(-50)).toBe(-50);
    const over = clampSwipeOffset(140);
    expect(over).toBeGreaterThan(SWIPE_TRIGGER_PX);
    expect(over).toBeLessThanOrEqual(104);
    expect(clampSwipeOffset(-300)).toBe(-104);
  });

  it("resolves check and remove swipe actions accurately", () => {
    expect(resolveSwipeAction(0)).toBeNull();
    expect(resolveSwipeAction(60)).toBeNull();
    expect(resolveSwipeAction(-60)).toBeNull();
    expect(resolveSwipeAction(SWIPE_TRIGGER_PX)).toBe("check");
    expect(resolveSwipeAction(-SWIPE_TRIGGER_PX)).toBe("remove");
  });
});

describe("collapsible aisle helpers", () => {
  it("toggles and expands aisles immutably", () => {
    const empty = new Set();
    const collapsed = toggleCollapsedSet(empty, "produce");
    expect(collapsed.has("produce")).toBe(true);
    expect(empty.has("produce")).toBe(false);

    const expanded = expandAisleInSet(collapsed, "produce");
    expect(expanded.has("produce")).toBe(false);
    expect(collapsed.has("produce")).toBe(true);

    const reopened = toggleCollapsedSet(collapsed, "produce");
    expect(reopened.has("produce")).toBe(false);
  });
});
