import React, { useMemo, useRef, useState } from "react";
import { groupItemsByStorePath, sortAisles } from "../lib/pathSort.js";
import { filterListItems } from "../lib/search.js";
import { QUICK_ADD_CHIPS, categorizeItem } from "../lib/categorizer.js";
import { processAndStoreItemImage } from "../lib/imageUpload.js";
import { ItemThumbnail } from "./ItemThumbnail.jsx";
import {
  IconCamera,
  IconCheck,
  IconChevronDown,
  IconImage,
  IconMapPin,
  IconSearch,
  IconTrash,
  IconX,
} from "./Icons.jsx";

export function GroceryListView({
  items,
  store,
  storeAisles,
  overrides,
  searchQuery = "",
  isCloud = false,
  householdId = null,
  supabaseClient = null,
  onSearchQueryChange,
  onToggleItem,
  onEditItem,
  onUpdateItemPhoto,
  onQuickAdd,
  onClearChecked,
  onUncheckAll,
  onNotify,
}) {
  const [cartExpanded, setCartExpanded] = useState(true);
  const [photoTarget, setPhotoTarget] = useState(null); // item for quick photo sheet
  const [photoBusy, setPhotoBusy] = useState(false);

  const cameraRef = useRef(null);
  const libraryRef = useRef(null);

  const allItems = items || [];
  const hasAnyItems = allItems.length > 0;
  const isFiltering = Boolean(String(searchQuery || "").trim());

  const totalCount = allItems.length;
  const totalCheckedCount = allItems.filter((i) => i.checked).length;
  const progressPct = totalCount > 0 ? Math.round((totalCheckedCount / totalCount) * 100) : 0;

  const aisleStepById = useMemo(() => {
    const map = new Map();
    sortAisles(storeAisles).forEach((aisle, idx) => {
      map.set(aisle.id, idx + 1);
    });
    return map;
  }, [storeAisles]);

  const filteredItems = useMemo(
    () => filterListItems(allItems, searchQuery, storeAisles, overrides, store?.id),
    [allItems, searchQuery, storeAisles, overrides, store?.id]
  );

  const unchecked = filteredItems.filter((i) => !i.checked);
  const checked = filteredItems
    .filter((i) => i.checked)
    .sort((a, b) => new Date(b.checked_at || 0).getTime() - new Date(a.checked_at || 0).getTime());

  const groups = groupItemsByStorePath(unchecked, storeAisles, overrides, store?.id);
  const checkedGroups = groupItemsByStorePath(checked, storeAisles, overrides, store?.id);
  const checkedFlat = checkedGroups.flatMap((g) => g.items);

  async function handleQuickPhotoFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !photoTarget) return;

    setPhotoBusy(true);
    try {
      const res = await processAndStoreItemImage({
        file,
        isCloud,
        householdId,
        supabaseClient,
      });
      await onUpdateItemPhoto?.(photoTarget, res.imageUrl);
      setPhotoTarget(null);
    } catch (err) {
      onNotify?.(err?.message || "Could not save photo");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function handleRemoveQuickPhoto() {
    if (!photoTarget) return;
    setPhotoBusy(true);
    try {
      await onUpdateItemPhoto?.(photoTarget, null);
      setPhotoTarget(null);
    } finally {
      setPhotoBusy(false);
    }
  }

  if (!hasAnyItems && !isFiltering) {
    return (
      <section className="empty-state">
        <div className="empty-illustration" aria-hidden="true">
          <ItemThumbnail item={{ name: "Groceries", category_key: "produce" }} size="lg" />
        </div>
        <h2>Your list is clear</h2>
        <p>
          Add items above or scan a barcode. Every item gets a visual thumbnail and sorts along your{" "}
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
      {/* Hidden file inputs for one-tap thumbnail photo updates */}
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only-input"
        onChange={handleQuickPhotoFile}
        tabIndex={-1}
      />
      <input
        ref={libraryRef}
        type="file"
        accept="image/*"
        className="sr-only-input"
        onChange={handleQuickPhotoFile}
        tabIndex={-1}
      />

      {/* Shopping Progress Card */}
      <div className="progress-card" aria-label={`Shopping progress: ${totalCheckedCount} of ${totalCount} in cart`}>
        <div className="progress-meta">
          <span className="progress-label">
            <strong className="tabular-nums">{totalCheckedCount}</strong> of{" "}
            <strong className="tabular-nums">{totalCount}</strong> in cart
          </span>
          <span className={`progress-pct tabular-nums ${progressPct === 100 ? "is-complete" : ""}`}>
            {progressPct}%
          </span>
        </div>
        <div className="progress-track" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
          <div
            className={`progress-fill ${progressPct === 100 ? "is-complete" : ""}`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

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
            <span className="search-count-pill tabular-nums">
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
          <span className="all-done-check" aria-hidden="true">
            <IconCheck size={18} />
          </span>
          <div>
            <strong>Everything is in the cart!</strong>
            <p>Nice run through {store?.name || "the store"}.</p>
          </div>
        </div>
      )}

      {groups.map((group, groupIdx) => {
        const stepNumber = aisleStepById.get(group.aisle.id) ?? groupIdx + 1;
        const aisleColor = group.aisle.color || "#135E49";
        return (
          <section key={group.aisle.id} className="aisle-section">
            <div className="aisle-header">
              <span
                className="aisle-step-badge tabular-nums"
                style={{ backgroundColor: aisleColor }}
                aria-label={`Stop ${stepNumber}`}
              >
                {stepNumber}
              </span>
              <h2 className="aisle-name">{group.aisle.name}</h2>
              <span className="aisle-count tabular-nums">{group.items.length}</span>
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

                    <ItemThumbnail
                      item={item}
                      size="md"
                      showPhotoBadge
                      onPhotoTap={(it) => setPhotoTarget(it)}
                      className="row-thumbnail"
                    />

                    <button
                      type="button"
                      className="item-body"
                      onClick={() => onEditItem(item, group.aisle.id, displaySpot)}
                    >
                      <div className="item-text-col">
                        <div className="item-title-line">
                          <span className="item-name">{item.name}</span>
                          {item.quantity && <span className="item-qty tabular-nums">{item.quantity}</span>}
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
        );
      })}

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
              <span className="tabular-nums">In Cart ({checkedFlat.length})</span>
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

                  <ItemThumbnail
                    item={item}
                    size="md"
                    className="row-thumbnail"
                  />

                  <button
                    type="button"
                    className="item-body"
                    onClick={() => onEditItem(item, item.resolved_aisle_id || null, item.resolved_spot || item.spot || "")}
                  >
                    <div className="item-text-col">
                      <div className="item-title-line">
                        <span className="item-name">{item.name}</span>
                        {item.quantity && <span className="item-qty tabular-nums">{item.quantity}</span>}
                      </div>
                    </div>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* One-tap quick photo chooser sheet */}
      {photoTarget && (
        <div className="modal-backdrop" onClick={() => !photoBusy && setPhotoTarget(null)}>
          <div
            className="sheet quick-photo-sheet"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label={`Photo for ${photoTarget.name}`}
          >
            <div className="sheet-header">
              <h2>Item Photo</h2>
              <button
                type="button"
                className="sheet-close"
                onClick={() => setPhotoTarget(null)}
                disabled={photoBusy}
                aria-label="Close"
              >
                <IconX size={20} />
              </button>
            </div>

            <div className="quick-photo-hero">
              <ItemThumbnail item={photoTarget} size="lg" />
              <div className="quick-photo-info">
                <strong>{photoTarget.name}</strong>
                <span>
                  {photoTarget.image_url
                    ? "Replace or remove the saved product photo."
                    : "Showing a curated illustration. Snap or pick a real photo of this exact product."}
                </span>
              </div>
            </div>

            <div className="quick-photo-actions">
              <button
                type="button"
                className="btn btn-primary full-width"
                onClick={() => cameraRef.current?.click()}
                disabled={photoBusy}
              >
                <IconCamera size={18} />
                <span>{photoBusy ? "Saving photo…" : "Take Photo"}</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary full-width"
                onClick={() => libraryRef.current?.click()}
                disabled={photoBusy}
              >
                <IconImage size={18} />
                <span>Choose from Library</span>
              </button>
              {photoTarget.image_url && (
                <button
                  type="button"
                  className="btn btn-danger-outline full-width"
                  onClick={handleRemoveQuickPhoto}
                  disabled={photoBusy}
                >
                  <IconTrash size={16} />
                  <span>Remove Photo (use illustration)</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
