import { describe, it, expect } from "vitest";
import { createUndoSnapshot, mergeRestoredItems } from "../src/lib/undo.js";

describe("undo helpers", () => {
  it("creates an immutable snapshot of deleted items", () => {
    const orig = [{ id: "a", name: "Milk", checked: true }];
    const snap = createUndoSnapshot(orig, "Cleared 1 item");
    orig[0].name = "Changed";
    expect(snap.label).toBe("Cleared 1 item");
    expect(snap.items[0].name).toBe("Milk");
  });

  it("restores removed items chronologically without duplicating existing IDs", () => {
    const current = [
      { id: "1", name: "Bananas", created_at: "2026-12-26T10:00:00.000Z" },
      { id: "3", name: "Milk", created_at: "2026-12-26T10:02:00.000Z" },
    ];
    const restored = [
      { id: "2", name: "Bread", created_at: "2026-12-26T10:01:00.000Z" },
      { id: "3", name: "Milk Duplicate", created_at: "2026-12-26T10:02:00.000Z" },
    ];
    const merged = mergeRestoredItems(current, restored);
    expect(merged.map((i) => i.id)).toEqual(["1", "2", "3"]);
    expect(merged[2].name).toBe("Milk");
  });
});
