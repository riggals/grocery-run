import React, { useMemo, useState } from "react";
import { groupItemsByStorePath } from "../lib/pathSort.js";
import { filterListItems } from "../lib/search.js";
import { QUICK_ADD_CHIPS, categorizeItem } from "../lib/categorizer.js";
import { IconCheck, IconChevronDown, IconMapPin, IconSearch, IconTrash, IconX } from "./Icons.jsx";

function ItemThumb({ src, alt }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return null;
  return (
    <img
      src={src}
      alt={alt || ""}
      className="item-thumb"
      loading="lazy"
      onError={() => setBroken(true)}
    />
  );
}

export function GroceryListView({
  items,
  store,
  storeAisles,
  overrides,
  searchQuery = "",
  onSearchQueryChange,
  onToggleItem,
  onEditItem,
  onQuickAdd,
  onClearChecked,
  onUncheckAll,
}) {
  const [cartExpanded, setCartExpanded] = useState(true);

  const hasAnyItems = (items || []).length > 0;
  const isFiltering = Boolean(String(searchQuery || "").trim());

  const filteredItems = useMemo(
    () => filterListItems(items, searchQuery, storeAisles, overrides, store?.id),
    [items, searchQuery, storeAisles, overrides, store?.id]
  );

  const unchecked = filteredItems.filter((i) => !i.checked);
  const checked = filteredItems
    .filter((i) => i.checked)
    .sort((a, b) => new Date(b.checked_at || 0).getTime() - new Date(a.checked_at || 0).getTime());

  const groups = groupItemsByStorePath(unchecked, storeAisles, overrides, store?.id);
  const checkedGroups = groupItemsByStorePath(checked, storeAisles, overrides, store?.id);
  const checkedFlat = checkedGroups.flatMap((g) => g.items);

  if (!hasAnyItems && !isFiltering) {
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
      {/* Compact real-time search bar */}
      <div className="list-search-bar">
        <IconSearch size={16} />
        <input
          type="text"
          className="list-search-input"
          placeholder="Search items, area, or spot…"
          value={searchQuery}
          onChange={(e) => onSearchQueryChange?.(e.target.value)}
          aria-label="Search grocery list"
        />
        {isFiltering && (
          <>
            <span className="search-count-pill">
              {filteredItems.length === 0
                ? "No matches"
                : `${filteredItems.length} ${filteredItems.length === 1 ? "match" : "matches"}`}
            </span>
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => onSearchQueryChange?.("")}
              aria-label="Clear search"
            >
              <IconX size={15} />
            </button>
          </>
        )}
      </div>

      {isFiltering && filteredItems.length === 0 && (
        <div className="search-empty-state">
          <p>No items match “{searchQuery.trim()}”</p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onSearchQueryChange?.("")}
          >
            Clear search
          </button>
        </div>
      )}

      {!isFiltering && unchecked.length === 0 && checked.length > 0 && (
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
            {group.items.map((item, idx) => {
              const displaySpot = item.resolved_spot || item.spot || "";
              const hasSub = Boolean(displaySpot || item.note || item.barcode);
              return (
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
                    onClick={() => onEditItem(item, group.aisle.id, displaySpot)}
                  >
                    <ItemThumb src={item.image_url} alt={item.name} />
                    <div className="item-text-col">
                      <div className="item-title-line">
                        <span className="item-name">{item.name}</span>
                        {item.quantity && <span className="item-qty">{item.quantity}</span>}
                      </div>
                      {hasSub && (
                        <div className="item-sub">
                          {displaySpot && (
                            <span className="spot-pill">
                              <IconMapPin size={11} />
                              <span>{displaySpot}</span>
                            </span>
                          )}
                          {item.note && <span className="item-note-text">{item.note}</span>}
                          {item.barcode && <span className="barcode-tag">Scanned</span>}
                        </div>
                      )}
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      {checkedFlat.length > 0 && (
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
              <span>In Cart ({checkedFlat.length})</span>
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
              {checkedFlat.map((item, idx) => (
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
                    onClick={() => onEditItem(item, item.resolved_aisle_id || null, item.resolved_spot || item.spot || "")}
                  >
                    <ItemThumb src={item.image_url} alt={item.name} />
                    <div className="item-text-col">
                      <div className="item-title-line">
                        <span className="item-name">{item.name}</span>
                        {item.quantity && <span className="item-qty">{item.quantity}</span>}
                      </div>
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
