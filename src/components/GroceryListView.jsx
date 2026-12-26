import React, { useState } from "react";
import { groupItemsByStorePath } from "../lib/pathSort.js";
import { QUICK_ADD_CHIPS, categorizeItem } from "../lib/categorizer.js";
import { IconCheck, IconChevronDown, IconTrash } from "./Icons.jsx";

export function GroceryListView({
  items,
  store,
  storeAisles,
  overrides,
  onToggleItem,
  onEditItem,
  onQuickAdd,
  onClearChecked,
  onUncheckAll,
}) {
  const [cartExpanded, setCartExpanded] = useState(true);

  const unchecked = (items || []).filter((i) => !i.checked);
  const checked = (items || [])
    .filter((i) => i.checked)
    .sort((a, b) => new Date(b.checked_at || 0).getTime() - new Date(a.checked_at || 0).getTime());

  const groups = groupItemsByStorePath(unchecked, storeAisles, overrides, store?.id);

  if (unchecked.length === 0 && checked.length === 0) {
    return (
      <section className="empty-state">
        <div className="empty-icon" aria-hidden="true">🛒</div>
        <h2>Your list is clear</h2>
        <p>
          Add items above or scan a barcode. Items automatically sort along your{" "}
          <strong>{store?.name || "store"}</strong> walking path.
        </p>
        <div className="chip-grid">
          {QUICK_ADD_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              className="quick-chip"
              onClick={() => onQuickAdd({ name: chip, quantity: "", category_key: categorizeItem(chip) })}
            >
              + {chip}
            </button>
          ))}
        </div>
      </section>
    );
  }

  return (
    <div className="list-content">
      {unchecked.length === 0 && checked.length > 0 && (
        <div className="all-done-banner">
          <span className="all-done-check" aria-hidden="true"><IconCheck size={18} /></span>
          <div>
            <strong>Everything is in the cart!</strong>
            <p>Nice run through {store?.name || "the store"}.</p>
          </div>
        </div>
      )}

      {groups.map((group) => (
        <section key={group.aisle.id} className="aisle-section">
          <div className="aisle-header">
            <span className="aisle-dot" style={{ backgroundColor: group.aisle.color || "#15614B" }} />
            <h2 className="aisle-name">{group.aisle.name}</h2>
            <span className="aisle-count">{group.items.length}</span>
          </div>
          <div className="aisle-card">
            {group.items.map((item, idx) => (
              <div key={item.id} className={`item-row ${idx > 0 ? "with-divider" : ""}`}>
                <button
                  type="button"
                  className="check-btn"
                  onClick={() => onToggleItem(item)}
                  aria-label={`Check off ${item.name}`}
                >
                  <span className="check-circle" />
                </button>
                <button
                  type="button"
                  className="item-body"
                  onClick={() => onEditItem(item, group.aisle.id)}
                >
                  <div className="item-title-line">
                    <span className="item-name">{item.name}</span>
                    {item.quantity && <span className="item-qty">{item.quantity}</span>}
                  </div>
                  {(item.note || item.barcode) && (
                    <div className="item-sub">
                      {item.note && <span>{item.note}</span>}
                      {item.barcode && <span className="barcode-tag">Scanned</span>}
                    </div>
                  )}
                </button>
              </div>
            ))}
          </div>
        </section>
      ))}

      {checked.length > 0 && (
        <section className="cart-section">
          <div className="cart-header">
            <button
              type="button"
              className="cart-toggle"
              onClick={() => setCartExpanded((v) => !v)}
              aria-expanded={cartExpanded}
            >
              <span className={`chevron ${cartExpanded ? "open" : ""}`}>
                <IconChevronDown size={17} />
              </span>
              <span>In Cart ({checked.length})</span>
            </button>
            <div className="cart-actions">
              <button type="button" className="text-btn" onClick={onUncheckAll}>
                Uncheck All
              </button>
              <button type="button" className="text-btn danger" onClick={onClearChecked}>
                <IconTrash size={14} />
                <span>Clear</span>
              </button>
            </div>
          </div>

          {cartExpanded && (
            <div className="aisle-card cart-card">
              {checked.map((item, idx) => (
                <div key={item.id} className={`item-row checked ${idx > 0 ? "with-divider" : ""}`}>
                  <button
                    type="button"
                    className="check-btn"
                    onClick={() => onToggleItem(item)}
                    aria-label={`Move ${item.name} back to list`}
                  >
                    <span className="check-circle is-checked">
                      <IconCheck size={14} />
                    </span>
                  </button>
                  <button
                    type="button"
                    className="item-body"
                    onClick={() => onEditItem(item, null)}
                  >
                    <div className="item-title-line">
                      <span className="item-name">{item.name}</span>
                      {item.quantity && <span className="item-qty">{item.quantity}</span>}
                    </div>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
