import React, { useMemo, useState } from "react";
import { buildStaplesCatalog } from "../lib/staples.js";
import { formatPrice } from "../lib/price.js";
import { ItemThumbnail } from "./ItemThumbnail.jsx";
import { IconCheck, IconSearch, IconStar, IconX } from "./Icons.jsx";

export function StaplesSheet({
  items = [],
  activeListItems = [],
  customStaples = [],
  overrides = [],
  store,
  storeAisles = [],
  onToggleStapleOnList,
  onClose,
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all"); // all | on_list | starred

  const catalog = useMemo(
    () =>
      buildStaplesCatalog({
        items,
        activeListItems,
        customStaples,
        overrides,
        storeAisles,
        storeId: store?.id,
      }),
    [items, activeListItems, customStaples, overrides, storeAisles, store?.id]
  );

  const onListCount = catalog.filter((s) => s.onList).length;
  const starredCount = catalog.filter((s) => s.isUserStarred).length;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter((entry) => {
      if (filter === "on_list" && !entry.onList) return false;
      if (filter === "starred" && !entry.isUserStarred) return false;
      if (!q) return true;
      return (
        entry.name.toLowerCase().includes(q) ||
        (entry.aisle?.name || "").toLowerCase().includes(q) ||
        (entry.spot || "").toLowerCase().includes(q)
      );
    });
  }, [catalog, query, filter]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="sheet staples-sheet"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Household staples"
      >
        <div className="sheet-header">
          <div>
            <h2>Staples</h2>
            <p className="sheet-subtitle">
              Tap a tile to add or remove from {store?.name || "your list"}.
            </p>
          </div>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Close staples">
            <IconX size={20} />
          </button>
        </div>

        <div className="staples-toolbar">
          <div className="list-search-bar staples-search">
            <IconSearch size={15} />
            <input
              type="text"
              className="list-search-input"
              placeholder="Filter staples…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Filter staples"
            />
            {query && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => setQuery("")}
                aria-label="Clear filter"
              >
                <IconX size={14} />
              </button>
            )}
          </div>

          <div className="staples-filter-pills" role="tablist" aria-label="Staples filter">
            <button
              type="button"
              role="tab"
              aria-selected={filter === "all"}
              className={`filter-pill ${filter === "all" ? "active" : ""}`}
              onClick={() => setFilter("all")}
            >
              All <span className="tabular-nums">{catalog.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === "on_list"}
              className={`filter-pill ${filter === "on_list" ? "active" : ""}`}
              onClick={() => setFilter("on_list")}
            >
              On list <span className="tabular-nums">{onListCount}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === "starred"}
              className={`filter-pill ${filter === "starred" ? "active" : ""}`}
              onClick={() => setFilter("starred")}
            >
              <IconStar size={12} filled={filter === "starred"} />
              <span>Starred</span>
              <span className="tabular-nums">{starredCount}</span>
            </button>
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="staples-empty">
            <p>
              {filter === "starred"
                ? "Star any item in Edit Item to pin your household favorites here."
                : "No staples match your filter."}
            </p>
          </div>
        ) : (
          <div className="staples-grid" data-testid="staples-grid">
            {visible.map((entry) => {
              const priceLabel = formatPrice(entry.price);
              return (
                <button
                  key={entry.key}
                  type="button"
                  className={`staple-tile ${entry.onList ? "is-active" : ""}`}
                  onClick={() => onToggleStapleOnList(entry)}
                  aria-pressed={entry.onList}
                  aria-label={`${entry.name}, ${entry.onList ? "on list — tap to remove" : "tap to add"}`}
                >
                  {entry.onList && (
                    <span className="staple-check-badge" aria-hidden="true">
                      <IconCheck size={12} />
                    </span>
                  )}
                  {entry.isUserStarred && !entry.onList && (
                    <span className="staple-star-badge" aria-hidden="true">
                      <IconStar size={11} filled />
                    </span>
                  )}
                  <ItemThumbnail item={entry} size="md" />
                  <span className="staple-name">{entry.name}</span>
                  <span className="staple-meta tabular-nums">
                    {entry.aisle?.name
                      ? entry.aisle.name.split(/\s*&\s*|\s*\/\s*/)[0]
                      : ""}
                    {priceLabel ? ` · ${priceLabel}` : ""}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="staples-footer">
          <span className="muted-sm">
            Tip: Open any item on your list and tap <strong>★ Staple</strong> to pin it here forever.
          </span>
          <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
