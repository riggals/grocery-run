import React, { useMemo, useState } from "react";
import { parseBulkInput, SAMPLE_RECIPE_TEXT } from "../lib/bulkParser.js";
import { normalizeItemKey } from "../lib/categorizer.js";
import { resolveAisleForItem, resolveSpotForItem, sortAisles } from "../lib/pathSort.js";
import { resolvePriceForItem } from "../lib/price.js";
import { IconCheck, IconClipboard, IconSparkles, IconX } from "./Icons.jsx";

export function BulkImportSheet({
  store,
  storeAisles = [],
  overrides = [],
  activeListItems = [],
  onImportItems,
  onClose,
}) {
  const [rawText, setRawText] = useState("");
  const [excludedKeys, setExcludedKeys] = useState(() => new Set());

  const aisleStepById = useMemo(() => {
    const map = new Map();
    sortAisles(storeAisles).forEach((aisle, idx) => map.set(aisle.id, idx + 1));
    return map;
  }, [storeAisles]);

  const existingKeys = useMemo(() => {
    const set = new Set();
    for (const it of activeListItems) {
      if (!it.checked) set.add(normalizeItemKey(it.name));
    }
    return set;
  }, [activeListItems]);

  const parsedItems = useMemo(() => {
    return parseBulkInput(rawText).map((item) => {
      const aisle = resolveAisleForItem(item, storeAisles, overrides, store?.id);
      const spot = resolveSpotForItem(item, overrides, store?.id);
      const price = resolvePriceForItem(item, overrides, store?.id);
      const stepNumber = aisle ? aisleStepById.get(aisle.id) : null;
      const alreadyOnList = existingKeys.has(item.key);
      return { ...item, aisle, spot, price, stepNumber, alreadyOnList };
    });
  }, [rawText, storeAisles, overrides, store?.id, aisleStepById, existingKeys]);

  const selectedItems = parsedItems.filter((it) => !excludedKeys.has(it.key));

  function handleTextChange(val) {
    setRawText(val);
    setExcludedKeys(new Set());
  }

  function handleToggleKey(key) {
    setExcludedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function handleTrySample() {
    setRawText(SAMPLE_RECIPE_TEXT);
    setExcludedKeys(new Set());
  }

  function handleImport() {
    if (selectedItems.length === 0) return;
    onImportItems(
      selectedItems.map((it) => ({
        name: it.name,
        quantity: it.quantity || "",
        note: it.note || "",
        category_key: it.category_key,
        aisleId: it.aisle?.id || null,
        spot: it.spot || "",
        price: it.price ?? null,
        rememberArea: false,
      }))
    );
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="sheet bulk-sheet"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Paste recipe or grocery list"
      >
        <div className="sheet-header">
          <div>
            <h2>Paste List or Recipe</h2>
            <p className="sheet-subtitle">
              Drop in ingredients or a texted list — we’ll map every item to{" "}
              <strong>{store?.name || "your store"}</strong>.
            </p>
          </div>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Close importer">
            <IconX size={20} />
          </button>
        </div>

        <div className="bulk-input-wrap">
          <div className="bulk-label-row">
            <label htmlFor="bulk-paste-area" className="field-label-inline">
              <IconClipboard size={15} />
              <span>Ingredients or items</span>
            </label>
            <button
              type="button"
              className="text-btn bulk-sample-btn"
              onClick={handleTrySample}
            >
              <IconSparkles size={13} />
              <span>Try recipe example</span>
            </button>
          </div>
          <textarea
            id="bulk-paste-area"
            className="text-input bulk-textarea"
            rows={5}
            placeholder={"• 1 lb ground beef\n• 2 cans black beans, drained\n• 1/2 lb cheddar cheese\nor comma-separated: milk, eggs, apples"}
            value={rawText}
            onChange={(e) => handleTextChange(e.target.value)}
            autoFocus
          />
        </div>

        {parsedItems.length > 0 && (
          <div className="bulk-preview-section">
            <div className="bulk-preview-header">
              <span className="eyebrow tabular-nums">
                Preview · {selectedItems.length} of {parsedItems.length} selected
              </span>
              {excludedKeys.size > 0 && (
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => setExcludedKeys(new Set())}
                >
                  Select all
                </button>
              )}
            </div>
            <div className="bulk-preview-list" data-testid="bulk-preview-list">
              {parsedItems.map((it) => {
                const included = !excludedKeys.has(it.key);
                return (
                  <button
                    key={it.key}
                    type="button"
                    className={`bulk-preview-row ${included ? "is-selected" : "is-excluded"}`}
                    onClick={() => handleToggleKey(it.key)}
                    aria-pressed={included}
                  >
                    <span className={`bulk-checkbox ${included ? "checked" : ""}`} aria-hidden="true">
                      {included && <IconCheck size={12} />}
                    </span>
                    <span className="bulk-item-body">
                      <span className="bulk-item-title">
                        <span className="bulk-item-name">{it.name}</span>
                        {it.quantity && (
                          <span className="item-qty tabular-nums">{it.quantity}</span>
                        )}
                        {it.alreadyOnList && (
                          <span className="bulk-dup-pill">On list</span>
                        )}
                      </span>
                      <span className="bulk-item-meta">
                        {it.aisle && (
                          <span className="bulk-aisle-tag">
                            <span
                              className="bulk-aisle-dot"
                              style={{ backgroundColor: it.aisle.color || "#135E49" }}
                            />
                            {it.stepNumber ? `#${it.stepNumber} ` : ""}
                            {it.aisle.name}
                          </span>
                        )}
                        {it.note && <span className="bulk-note-text">{it.note}</span>}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="sheet-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={selectedItems.length === 0}
            onClick={handleImport}
            data-testid="bulk-import-submit"
          >
            Add {selectedItems.length || ""} {selectedItems.length === 1 ? "Item" : "Items"}
          </button>
        </div>
      </div>
    </div>
  );
}
