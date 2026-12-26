import React, { useMemo, useState } from "react";
import { parseItemInput, categorizeItem } from "../lib/categorizer.js";
import { resolveAisleForItem } from "../lib/pathSort.js";
import { IconBarcode, IconPlus } from "./Icons.jsx";

export function AddItemBar({ storeAisles, overrides, storeId, onAddItem, onOpenScanner }) {
  const [text, setText] = useState("");

  const preview = useMemo(() => {
    if (!text.trim()) return null;
    const parsed = parseItemInput(text);
    if (!parsed.name) return null;
    const cat = categorizeItem(parsed.name);
    const aisle = resolveAisleForItem(
      { name: parsed.name, category_key: cat },
      storeAisles,
      overrides,
      storeId
    );
    return { ...parsed, category_key: cat, aisle };
  }, [text, storeAisles, overrides, storeId]);

  function handleSubmit(e) {
    e.preventDefault();
    const parsed = parseItemInput(text);
    if (!parsed.name) return;
    onAddItem({
      name: parsed.name,
      quantity: parsed.quantity,
      category_key: categorizeItem(parsed.name),
    });
    setText("");
  }

  return (
    <div className="add-bar-wrap">
      <form className="add-bar" onSubmit={handleSubmit}>
        <input
          type="text"
          className="add-input"
          placeholder="Add item (e.g. 2 gal Milk, Bananas)"
          value={text}
          onChange={(e) => setText(e.target.value)}
          enterKeyHint="done"
          aria-label="Add grocery item"
        />
        {text.trim() && (
          <button type="submit" className="add-submit-btn" aria-label="Add item">
            <IconPlus size={20} />
          </button>
        )}
        <button
          type="button"
          className="scan-btn"
          onClick={onOpenScanner}
          aria-label="Scan barcode"
          title="Scan barcode"
        >
          <IconBarcode size={21} />
          <span className="scan-label">Scan</span>
        </button>
      </form>
      {preview?.aisle && (
        <div className="add-preview">
          <span className="aisle-dot" style={{ backgroundColor: preview.aisle.color }} />
          <span>
            Goes to <strong>{preview.aisle.name}</strong>
            {preview.quantity ? ` · Qty: ${preview.quantity}` : ""}
          </span>
        </div>
      )}
    </div>
  );
}
