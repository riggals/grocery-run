import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { groupItemsByStorePath, sortAisles } from "../lib/pathSort.js";
import { filterListItems } from "../lib/search.js";
import { calculateCartTotals, formatPrice, getItemLineTotal } from "../lib/price.js";
import { QUICK_ADD_CHIPS, categorizeItem } from "../lib/categorizer.js";
import { processAndStoreItemImage } from "../lib/imageUpload.js";
import {
  computeAutoScrollDelta,
  getQuickDropAisles,
  hasExceededDragThreshold,
  isValidDropTarget,
  resolveDropAisleFromElements,
} from "../lib/interactions.js";
import { ItemThumbnail } from "./ItemThumbnail.jsx";
import { SwipeableItemRow } from "./SwipeableItemRow.jsx";
import {
  IconCamera,
  IconCheck,
  IconChevronDown,
  IconGrip,
  IconImage,
  IconMapPin,
  IconSearch,
  IconStar,
  IconSun,
  IconTrash,
  IconX,
} from "./Icons.jsx";

export function GroceryListView({
  items,
  store,
  storeAisles,
  overrides,
  searchQuery = "",
  searchInputRef = null,
  wakeLockActive = false,
  collapsedAisles = null,
  isCloud = false,
  householdId = null,
  supabaseClient = null,
  onSearchQueryChange,
  onToggleWakeLock,
  onToggleItem,
  onDeleteItem,
  onMoveItemToAisle,
  onToggleAisleCollapsed,
  onExpandAisle,
  onEditItem,
  onUpdateItemPhoto,
  onQuickAdd,
  onClearChecked,
  onFinishTrip,
  onUncheckAll,
  onNotify,
}) {
  const [cartExpanded, setCartExpanded] = useState(true);
  const [photoTarget, setPhotoTarget] = useState(null);
  const [photoBusy, setPhotoBusy] = useState(false);

  // Active item drag state (null when idle)
  const [dragState, setDragState] = useState(null);
  // { item, sourceAisleId, hoverAisleId, hoverIsPill, cardWidth, offsetX, offsetY }

  const cameraRef = useRef(null);
  const libraryRef = useRef(null);
  const ghostRef = useRef(null);
  const dragSessionRef = useRef(null);
  const scrollRafRef = useRef(null);
  const listenersCleanupRef = useRef(null);

  const allItems = items || [];
  const hasAnyItems = allItems.length > 0;
  const isFiltering = Boolean(String(searchQuery || "").trim());

  const totalCount = allItems.length;
  const totalCheckedCount = allItems.filter((i) => i.checked).length;
  const progressPct = totalCount > 0 ? Math.round((totalCheckedCount / totalCount) * 100) : 0;

  const totals = useMemo(() => calculateCartTotals(allItems), [allItems]);

  const orderedAisles = useMemo(() => sortAisles(storeAisles), [storeAisles]);

  const aisleStepById = useMemo(() => {
    const map = new Map();
    orderedAisles.forEach((aisle, idx) => {
      map.set(aisle.id, idx + 1);
    });
    return map;
  }, [orderedAisles]);

  const aisleById = useMemo(() => {
    const map = new Map();
    orderedAisles.forEach((aisle) => map.set(aisle.id, aisle));
    return map;
  }, [orderedAisles]);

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

  const aisleItemCounts = useMemo(() => {
    const map = new Map();
    groups.forEach((g) => map.set(g.aisle.id, g.items.length));
    return map;
  }, [groups]);

  const quickDropAisles = useMemo(() => {
    if (!dragState) return [];
    return getQuickDropAisles(orderedAisles, dragState.sourceAisleId, aisleItemCounts);
  }, [dragState, orderedAisles, aisleItemCounts]);

  const updateGhostTransform = useCallback((clientX, clientY, _offsetX, offsetY) => {
    const el = ghostRef.current;
    if (!el) return;
    const cardW = el.offsetWidth || Math.min(window.innerWidth - 28, 420);
    const baseLeft = Math.max(12, Math.round((window.innerWidth - cardW) / 2));
    // Subtle clamped horizontal follow so the card never clips off a 390px screen
    const drift = Math.max(-10, Math.min(10, Math.round((clientX - window.innerWidth / 2) * 0.08)));
    const x = baseLeft + drift;
    const y = Math.round(clientY - offsetY);
    el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1.03)`;
  }, []);

  const hitTestDropTarget = useCallback((clientX, clientY) => {
    if (typeof document.elementsFromPoint !== "function") return null;
    const stack = document.elementsFromPoint(clientX, clientY);
    return resolveDropAisleFromElements(stack);
  }, []);

  const getHeaderHeight = useCallback(() => {
    const header = document.querySelector(".app-header");
    return header ? Math.round(header.getBoundingClientRect().height) : 68;
  }, []);

  const stopDrag = useCallback((commit = false) => {
    if (scrollRafRef.current) {
      cancelAnimationFrame(scrollRafRef.current);
      scrollRafRef.current = null;
    }
    if (listenersCleanupRef.current) {
      listenersCleanupRef.current();
      listenersCleanupRef.current = null;
    }
    document.body.classList.remove("is-item-dragging");

    const session = dragSessionRef.current;
    dragSessionRef.current = null;

    if (session && session.active && commit) {
      const targetId = session.hoverAisleId;
      if (isValidDropTarget(targetId, session.sourceAisleId)) {
        onExpandAisle?.(targetId);
        onMoveItemToAisle?.(session.item, session.sourceAisleId, targetId);
      }
    }
    setDragState(null);
  }, [onExpandAisle, onMoveItemToAisle]);

  useEffect(() => {
    return () => {
      stopDrag(false);
    };
  }, [stopDrag]);

  const startAutoScrollLoop = useCallback(() => {
    if (scrollRafRef.current) return;
    const tick = () => {
      const session = dragSessionRef.current;
      if (!session || !session.active) {
        scrollRafRef.current = null;
        return;
      }
      const headerH = getHeaderHeight();
      const delta = computeAutoScrollDelta(session.lastY, window.innerHeight, headerH + 44, 88);
      if (delta !== 0) {
        window.scrollBy(0, delta);
        // Re-evaluate hovered target while scrolling underneath stationary finger
        const hit = hitTestDropTarget(session.lastX, session.lastY);
        const nextHover =
          hit && isValidDropTarget(hit.aisleId, session.sourceAisleId) ? hit.aisleId : null;
        const nextIsPill = Boolean(hit && hit.isQuickPill && nextHover);
        if (nextHover !== session.hoverAisleId || nextIsPill !== session.hoverIsPill) {
          session.hoverAisleId = nextHover;
          session.hoverIsPill = nextIsPill;
          setDragState((prev) =>
            prev ? { ...prev, hoverAisleId: nextHover, hoverIsPill: nextIsPill } : prev
          );
        }
      }
      scrollRafRef.current = requestAnimationFrame(tick);
    };
    scrollRafRef.current = requestAnimationFrame(tick);
  }, [getHeaderHeight, hitTestDropTarget]);

  const handleDragHandlePointerDown = useCallback(
    (e, item, sourceAisleId) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (orderedAisles.length < 2) return;
      e.stopPropagation();

      const rowEl = e.currentTarget.closest(".item-row") || e.currentTarget;
      const rect = rowEl.getBoundingClientRect();
      const offsetX = Math.min(Math.max(24, e.clientX - rect.left), rect.width - 24);
      const offsetY = Math.min(Math.max(18, e.clientY - rect.top), Math.min(rect.height, 64) - 12);

      // Clean up any stale drag
      stopDrag(false);

      const session = {
        active: false,
        pointerId: e.pointerId,
        item,
        sourceAisleId,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        offsetX,
        offsetY,
        cardWidth: Math.min(rect.width, typeof window !== "undefined" ? window.innerWidth - 28 : 362, 420),
        hoverAisleId: null,
        hoverIsPill: false,
        headerHeight: getHeaderHeight(),
      };
      dragSessionRef.current = session;

      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore if capture is unsupported
      }

      const onPointerMove = (moveEvent) => {
        const s = dragSessionRef.current;
        if (!s || moveEvent.pointerId !== s.pointerId) return;

        s.lastX = moveEvent.clientX;
        s.lastY = moveEvent.clientY;

        if (!s.active) {
          const dx = moveEvent.clientX - s.startX;
          const dy = moveEvent.clientY - s.startY;
          if (!hasExceededDragThreshold(dx, dy)) return;

          s.active = true;
          document.body.classList.add("is-item-dragging");
          setDragState({
            item: s.item,
            sourceAisleId: s.sourceAisleId,
            hoverAisleId: null,
            hoverIsPill: false,
            cardWidth: s.cardWidth,
            offsetX: s.offsetX,
            offsetY: s.offsetY,
            initialX: moveEvent.clientX,
            initialY: moveEvent.clientY,
            headerHeight: s.headerHeight,
          });
          startAutoScrollLoop();
        }

        if (moveEvent.cancelable) moveEvent.preventDefault();
        updateGhostTransform(moveEvent.clientX, moveEvent.clientY, s.offsetX, s.offsetY);

        const hit = hitTestDropTarget(moveEvent.clientX, moveEvent.clientY);
        const nextHover =
          hit && isValidDropTarget(hit.aisleId, s.sourceAisleId) ? hit.aisleId : null;
        const nextIsPill = Boolean(hit && hit.isQuickPill && nextHover);
        if (nextHover !== s.hoverAisleId || nextIsPill !== s.hoverIsPill) {
          s.hoverAisleId = nextHover;
          s.hoverIsPill = nextIsPill;
          setDragState((prev) =>
            prev ? { ...prev, hoverAisleId: nextHover, hoverIsPill: nextIsPill } : prev
          );
        }
      };

      const onTouchMoveGuard = (touchEvent) => {
        if (dragSessionRef.current?.active && touchEvent.cancelable) {
          touchEvent.preventDefault();
        }
      };

      const onPointerUp = (upEvent) => {
        const s = dragSessionRef.current;
        if (!s || upEvent.pointerId !== s.pointerId) return;
        // Final hit test at exact release coordinates
        if (s.active) {
          const hit = hitTestDropTarget(upEvent.clientX, upEvent.clientY);
          const finalTarget =
            hit && isValidDropTarget(hit.aisleId, s.sourceAisleId) ? hit.aisleId : s.hoverAisleId;
          s.hoverAisleId = finalTarget;
        }
        stopDrag(true);
      };

      const onPointerCancel = (cancelEvent) => {
        const s = dragSessionRef.current;
        if (!s || cancelEvent.pointerId !== s.pointerId) return;
        stopDrag(false);
      };

      const onKeyDown = (keyEvent) => {
        if (keyEvent.key === "Escape") {
          stopDrag(false);
        }
      };

      window.addEventListener("pointermove", onPointerMove, { passive: false });
      window.addEventListener("touchmove", onTouchMoveGuard, { passive: false });
      window.addEventListener("pointerup", onPointerUp);
      window.addEventListener("pointercancel", onPointerCancel);
      window.addEventListener("keydown", onKeyDown);

      listenersCleanupRef.current = () => {
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("touchmove", onTouchMoveGuard);
        window.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("pointercancel", onPointerCancel);
        window.removeEventListener("keydown", onKeyDown);
      };
    },
    [
      getHeaderHeight,
      hitTestDropTarget,
      orderedAisles.length,
      startAutoScrollLoop,
      stopDrag,
      updateGhostTransform,
    ]
  );

  // Position ghost card immediately on mount so frame 0 matches the finger
  useEffect(() => {
    if (dragState && ghostRef.current && dragSessionRef.current) {
      updateGhostTransform(
        dragSessionRef.current.lastX,
        dragSessionRef.current.lastY,
        dragState.offsetX,
        dragState.offsetY
      );
    }
  }, [dragState, updateGhostTransform]);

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
          Add items above, tap <strong>Staples</strong>, paste a recipe, or scan a barcode. Every item sorts along your{" "}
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

  const canDragItems = orderedAisles.length >= 2;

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

      {/* Shopping Progress Card with Est. Total & Stay Awake toggle */}
      <div className="progress-card" aria-label={`Shopping progress: ${totalCheckedCount} of ${totalCount} in cart`}>
        <div className="progress-meta">
          <span className="progress-label">
            <strong className="tabular-nums">{totalCheckedCount}</strong> of{" "}
            <strong className="tabular-nums">{totalCount}</strong> in cart
          </span>
          <div className="progress-meta-right">
            <button
              type="button"
              className={`awake-pill ${wakeLockActive ? "is-active" : ""}`}
              onClick={onToggleWakeLock}
              aria-pressed={wakeLockActive}
              title="Keep phone screen awake while shopping"
              data-testid="stay-awake-btn"
            >
              <IconSun size={13} />
              <span>{wakeLockActive ? "Awake On" : "Stay Awake"}</span>
            </button>
            <span className={`progress-pct tabular-nums ${progressPct === 100 ? "is-complete" : ""}`}>
              {progressPct}%
            </span>
          </div>
        </div>
        <div className="progress-track" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
          <div
            className={`progress-fill ${progressPct === 100 ? "is-complete" : ""}`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
        {totals.hasAnyPrices && (
          <div className="progress-totals tabular-nums" data-testid="cart-totals-bar">
            <span>
              In cart <strong>{formatPrice(totals.inCartTotal)}</strong>
            </span>
            <span className="totals-sep" aria-hidden="true">·</span>
            <span>
              Est. <strong>{formatPrice(totals.estimatedTotal)}</strong>
            </span>
          </div>
        )}
      </div>

      {/* Compact real-time search bar */}
      <div className="list-search-bar">
        <IconSearch size={16} />
        <input
          ref={searchInputRef}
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

      {/* Peak-End Trip Complete Celebration Card */}
      {!isFiltering && unchecked.length === 0 && checked.length > 0 && (
        <div className="trip-complete-card" data-testid="trip-complete-card" role="status">
          <div className="trip-complete-top">
            <span className="trip-complete-badge" aria-hidden="true">
              <IconCheck size={22} />
            </span>
            <div className="trip-complete-copy">
              <strong>Shopping trip complete!</strong>
              <p>Nice run through {store?.name || "the store"} — every item is in the cart.</p>
            </div>
          </div>

          <div className="trip-complete-stats tabular-nums">
            <div className="trip-stat">
              <span className="trip-stat-value">{totalCheckedCount}</span>
              <span className="trip-stat-label">{totalCheckedCount === 1 ? "item" : "items"}</span>
            </div>
            {totals.hasAnyPrices && (
              <div className="trip-stat">
                <span className="trip-stat-value">{formatPrice(totals.estimatedTotal)}</span>
                <span className="trip-stat-label">est. total</span>
              </div>
            )}
            <div className="trip-stat">
              <span className="trip-stat-value">{store?.name || "Store"}</span>
              <span className="trip-stat-label">store path</span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary full-width trip-finish-btn"
            onClick={onFinishTrip || onClearChecked}
            data-testid="finish-trip-btn"
          >
            <IconCheck size={17} />
            <span>Finish &amp; Clear Cart</span>
          </button>
        </div>
      )}

      {groups.map((group, groupIdx) => {
        const stepNumber = aisleStepById.get(group.aisle.id) ?? groupIdx + 1;
        const aisleColor = group.aisle.color || "#135E49";
        const isCollapsed = Boolean(collapsedAisles?.has?.(group.aisle.id)) && !isFiltering;
        const isDropTarget =
          Boolean(dragState) &&
          dragState.hoverAisleId === group.aisle.id &&
          isValidDropTarget(group.aisle.id, dragState.sourceAisleId);

        return (
          <section
            key={group.aisle.id}
            className={`aisle-section ${isCollapsed ? "is-collapsed" : ""} ${isDropTarget ? "is-drop-target" : ""}`}
            data-drop-aisle-id={group.aisle.id}
            data-aisle-section={group.aisle.name}
          >
            <div className="aisle-header">
              <button
                type="button"
                className="aisle-header-btn"
                onClick={() => onToggleAisleCollapsed?.(group.aisle.id)}
                aria-expanded={!isCollapsed}
                aria-label={`${isCollapsed ? "Expand" : "Collapse"} ${group.aisle.name} section (${group.items.length} items)`}
                data-testid={`aisle-toggle-${group.aisle.id}`}
              >
                <span
                  className="aisle-step-badge tabular-nums"
                  style={{ backgroundColor: aisleColor }}
                  aria-label={`Stop ${stepNumber}`}
                >
                  {stepNumber}
                </span>
                <h2 className="aisle-name">{group.aisle.name}</h2>
                {isDropTarget && (
                  <span className="drop-target-pill">Drop here</span>
                )}
                <span className="aisle-count tabular-nums">{group.items.length}</span>
                <span className={`aisle-chevron ${isCollapsed ? "" : "open"}`} aria-hidden="true">
                  <IconChevronDown size={16} />
                </span>
              </button>
            </div>

            <div className={`aisle-collapse ${isCollapsed ? "is-collapsed" : "is-open"}`}>
              <div className="aisle-collapse-inner">
                <div className="aisle-card">
                  {group.items.map((item, idx) => {
                    const displaySpot = item.resolved_spot || item.spot || "";
                    const lineTotal = getItemLineTotal(item);
                    const priceLabel = formatPrice(lineTotal);
                    const hasSub = Boolean(displaySpot || item.note || item.barcode);
                    const isDragSource = dragState?.item?.id === item.id;

                    return (
                      <SwipeableItemRow
                        key={item.id}
                        className={`${idx > 0 ? "with-divider" : ""} ${isDragSource ? "is-drag-source" : ""}`}
                        itemName={item.name}
                        isChecked={false}
                        disabled={Boolean(dragState)}
                        onSwipeRight={() => onToggleItem(item)}
                        onSwipeLeft={() => onDeleteItem?.(item.id)}
                        testId={`item-row-${item.id}`}
                      >
                        <div
                          className={`item-row ${isDragSource ? "is-drag-source" : ""}`}
                          data-item-id={item.id}
                          data-item-name={item.name}
                        >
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
                                <span className="item-name">
                                  {item.is_staple && (
                                    <span className="staple-inline-star" title="Household staple" aria-label="Staple">
                                      <IconStar size={12} filled />
                                    </span>
                                  )}
                                  {item.name}
                                </span>
                                <span className="item-pills-right">
                                  {item.quantity && <span className="item-qty tabular-nums">{item.quantity}</span>}
                                  {priceLabel && <span className="item-price-pill tabular-nums">{priceLabel}</span>}
                                </span>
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

                          {canDragItems && (
                            <button
                              type="button"
                              className="item-drag-handle"
                              data-testid="item-drag-handle"
                              aria-label={`Drag ${item.name} to another section`}
                              title="Drag to move to another section"
                              onPointerDown={(e) => handleDragHandlePointerDown(e, item, group.aisle.id)}
                            >
                              <IconGrip size={16} />
                            </button>
                          )}
                        </div>
                      </SwipeableItemRow>
                    );
                  })}
                </div>
              </div>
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
              {checkedFlat.map((item, idx) => {
                const lineTotal = getItemLineTotal(item);
                const priceLabel = formatPrice(lineTotal);
                return (
                  <SwipeableItemRow
                    key={item.id}
                    className={idx > 0 ? "with-divider" : ""}
                    itemName={item.name}
                    isChecked
                    onSwipeRight={() => onToggleItem(item)}
                    onSwipeLeft={() => onDeleteItem?.(item.id)}
                    testId={`cart-row-${item.id}`}
                  >
                    <div className="item-row checked" data-item-id={item.id} data-item-name={item.name}>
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
                            <span className="item-pills-right">
                              {item.quantity && <span className="item-qty tabular-nums">{item.quantity}</span>}
                              {priceLabel && <span className="item-price-pill is-checked tabular-nums">{priceLabel}</span>}
                            </span>
                          </div>
                        </div>
                      </button>
                    </div>
                  </SwipeableItemRow>
                );
              })}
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

      {/* Portaled Quick-Drop Strip + Floating Lifted Preview Card */}
      {dragState &&
        typeof document !== "undefined" &&
        createPortal(
          <>
            <div
              className="quick-drop-strip"
              style={{ top: `${dragState.headerHeight + 6}px` }}
              data-testid="quick-drop-strip"
              role="region"
              aria-label="Move item to another section"
            >
              <div className="quick-drop-header">
                <span>Move to another section</span>
                {dragState.hoverAisleId && aisleById.get(dragState.hoverAisleId) && (
                  <strong className="quick-drop-target-label">
                    Drop in {aisleById.get(dragState.hoverAisleId).name}
                  </strong>
                )}
              </div>
              <div className="quick-drop-pills">
                {quickDropAisles.map((aisle) => {
                  const isHovered = dragState.hoverAisleId === aisle.id;
                  return (
                    <div
                      key={aisle.id}
                      className={`quick-drop-pill ${aisle.itemCount === 0 ? "is-empty" : ""} ${isHovered ? "is-hover" : ""}`}
                      data-drop-aisle-id={aisle.id}
                      data-drop-pill="true"
                      data-testid={`quick-drop-pill-${aisle.id}`}
                    >
                      <span
                        className="quick-drop-dot"
                        style={{ backgroundColor: aisle.color || "#135E49" }}
                        aria-hidden="true"
                      />
                      <span className="quick-drop-name">{aisle.name}</span>
                      <span className="quick-drop-count tabular-nums">{aisle.itemCount}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div
              ref={ghostRef}
              className="drag-ghost-card"
              style={{
                width: `${dragState.cardWidth}px`,
                transform: `translate3d(${Math.max(12, Math.round(((typeof window !== "undefined" ? window.innerWidth : 390) - dragState.cardWidth) / 2))}px, ${Math.round(dragState.initialY - dragState.offsetY)}px, 0) scale(1.03)`,
              }}
              aria-hidden="true"
              data-testid="drag-ghost-card"
            >
              <span className="drag-ghost-grip">
                <IconGrip size={16} />
              </span>
              <ItemThumbnail item={dragState.item} size="sm" />
              <div className="drag-ghost-info">
                <span className="drag-ghost-name">{dragState.item.name}</span>
                {dragState.item.quantity && (
                  <span className="drag-ghost-qty tabular-nums">{dragState.item.quantity}</span>
                )}
              </div>
              {dragState.hoverAisleId && aisleById.get(dragState.hoverAisleId) && (
                <span className="drag-ghost-dest">
                  → {aisleById.get(dragState.hoverAisleId).name}
                </span>
              )}
            </div>
          </>,
          document.body
        )}
    </div>
  );
}
