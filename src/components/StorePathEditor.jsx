import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { sortAisles, moveAisle, reverseAisles } from "../lib/pathSort.js";
import { AISLE_COLORS } from "../lib/storeTemplates.js";
import {
  computeAisleInsertionIndex,
  computeAutoScrollDelta,
  hasExceededDragThreshold,
  insertionToMoveIndex,
} from "../lib/interactions.js";
import { IconArrowUp, IconArrowDown, IconSwap, IconPlus, IconTrash, IconGrip, IconX } from "./Icons.jsx";

export function StorePathEditor({
  stores,
  activeStore,
  storeAisles,
  onSelectStore,
  onReorderAisles,
  onAddAisle,
  onRenameAisle,
  onDeleteAisle,
  onCreateStore,
  onDeleteStore,
  newStoreModalOpen,
  setNewStoreModalOpen,
}) {
  const ordered = sortAisles(storeAisles);
  const [newAisleName, setNewAisleName] = useState("");
  const [editingAisleId, setEditingAisleId] = useState(null);
  const [editingName, setEditingName] = useState("");
  const [dragState, setDragState] = useState(null);
  // { fromIndex, insertionIndex, aisle, stepNum, rowWidth, rowLeft, initialY, offsetY }

  const [storeName, setStoreName] = useState("");
  const [templateKey, setTemplateKey] = useState("aldi");

  const listRef = useRef(null);
  const ghostRef = useRef(null);
  const sessionRef = useRef(null);
  const rafRef = useRef(null);
  const cleanupRef = useRef(null);

  const getHeaderHeight = useCallback(() => {
    const header = document.querySelector(".app-header");
    return header ? Math.round(header.getBoundingClientRect().height) : 68;
  }, []);

  const measureInsertion = useCallback((pointerY) => {
    const container = listRef.current;
    if (!container) return 0;
    const rows = Array.from(container.querySelectorAll("[data-path-row-idx]"));
    const rects = rows.map((el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, height: r.height };
    });
    return computeAisleInsertionIndex(rects, pointerY);
  }, []);

  const updateGhostY = useCallback((clientY, offsetY) => {
    const el = ghostRef.current;
    if (!el) return;
    el.style.transform = `translate3d(0, ${Math.round(clientY - offsetY)}px, 0) scale(1.02)`;
  }, []);

  const stopDrag = useCallback(
    (commit = false) => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
      document.body.classList.remove("is-path-dragging");

      const s = sessionRef.current;
      sessionRef.current = null;

      if (s && s.active && commit && activeStore) {
        const toIndex = insertionToMoveIndex(s.fromIndex, s.insertionIndex, s.ordered.length);
        if (toIndex !== s.fromIndex) {
          onReorderAisles(activeStore.id, moveAisle(s.ordered, s.fromIndex, toIndex));
        }
      }
      setDragState(null);
    },
    [activeStore, onReorderAisles]
  );

  useEffect(() => {
    return () => {
      stopDrag(false);
    };
  }, [stopDrag]);

  const startAutoScroll = useCallback(() => {
    if (rafRef.current) return;
    const tick = () => {
      const s = sessionRef.current;
      if (!s || !s.active) {
        rafRef.current = null;
        return;
      }
      const delta = computeAutoScrollDelta(s.lastY, window.innerHeight, getHeaderHeight() + 8, 92);
      if (delta !== 0) {
        window.scrollBy(0, delta);
        const nextSlot = measureInsertion(s.lastY);
        if (nextSlot !== s.insertionIndex) {
          s.insertionIndex = nextSlot;
          setDragState((prev) => (prev ? { ...prev, insertionIndex: nextSlot } : prev));
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [getHeaderHeight, measureInsertion]);

  const handleDragPointerDown = useCallback(
    (e, aisle, idx) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (ordered.length < 2 || editingAisleId === aisle.id) return;
      e.stopPropagation();

      const rowEl = e.currentTarget.closest(".aisle-editor-row") || e.currentTarget;
      const rect = rowEl.getBoundingClientRect();
      const offsetY = Math.min(Math.max(18, e.clientY - rect.top), rect.height - 14);

      stopDrag(false);

      const session = {
        active: false,
        pointerId: e.pointerId,
        fromIndex: idx,
        insertionIndex: idx,
        ordered: [...ordered],
        aisle,
        startX: e.clientX,
        startY: e.clientY,
        lastY: e.clientY,
        offsetY,
        rowWidth: rect.width,
        rowLeft: rect.left,
      };
      sessionRef.current = session;

      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore if unavailable
      }

      const onPointerMove = (moveEvent) => {
        const s = sessionRef.current;
        if (!s || moveEvent.pointerId !== s.pointerId) return;

        s.lastY = moveEvent.clientY;
        if (!s.active) {
          const dx = moveEvent.clientX - s.startX;
          const dy = moveEvent.clientY - s.startY;
          if (!hasExceededDragThreshold(dx, dy)) return;

          s.active = true;
          const slot = measureInsertion(moveEvent.clientY);
          s.insertionIndex = slot;
          document.body.classList.add("is-path-dragging");
          setDragState({
            fromIndex: s.fromIndex,
            insertionIndex: slot,
            aisle: s.aisle,
            stepNum: s.fromIndex + 1,
            rowWidth: s.rowWidth,
            rowLeft: s.rowLeft,
            initialY: moveEvent.clientY,
            offsetY: s.offsetY,
          });
          startAutoScroll();
        }

        if (moveEvent.cancelable) moveEvent.preventDefault();
        updateGhostY(moveEvent.clientY, s.offsetY);

        const nextSlot = measureInsertion(moveEvent.clientY);
        if (nextSlot !== s.insertionIndex) {
          s.insertionIndex = nextSlot;
          setDragState((prev) => (prev ? { ...prev, insertionIndex: nextSlot } : prev));
        }
      };

      const onTouchMoveGuard = (touchEvent) => {
        if (sessionRef.current?.active && touchEvent.cancelable) {
          touchEvent.preventDefault();
        }
      };

      const onPointerUp = (upEvent) => {
        const s = sessionRef.current;
        if (!s || upEvent.pointerId !== s.pointerId) return;
        if (s.active) {
          s.insertionIndex = measureInsertion(upEvent.clientY);
        }
        stopDrag(true);
      };

      const onPointerCancel = (cancelEvent) => {
        const s = sessionRef.current;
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

      cleanupRef.current = () => {
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("touchmove", onTouchMoveGuard);
        window.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("pointercancel", onPointerCancel);
        window.removeEventListener("keydown", onKeyDown);
      };
    },
    [editingAisleId, measureInsertion, ordered, startAutoScroll, stopDrag, updateGhostY]
  );

  useEffect(() => {
    if (dragState && ghostRef.current && sessionRef.current) {
      updateGhostY(sessionRef.current.lastY, dragState.offsetY);
    }
  }, [dragState, updateGhostY]);

  function handleAddAisle(e) {
    e.preventDefault();
    const trimmed = newAisleName.trim();
    if (!trimmed || !activeStore) return;
    const color = AISLE_COLORS[ordered.length % AISLE_COLORS.length];
    onAddAisle(activeStore.id, trimmed, color);
    setNewAisleName("");
  }

  function handleStartEdit(aisle) {
    setEditingAisleId(aisle.id);
    setEditingName(aisle.name);
  }

  function handleCommitEdit(aisleId) {
    const trimmed = editingName.trim();
    if (trimmed) {
      onRenameAisle(aisleId, trimmed);
    }
    setEditingAisleId(null);
  }

  function handleCreateStoreSubmit(e) {
    e.preventDefault();
    const trimmed = storeName.trim();
    if (!trimmed) return;
    onCreateStore(trimmed, templateKey);
    setStoreName("");
    setTemplateKey("aldi");
    setNewStoreModalOpen(false);
  }

  return (
    <div className="path-editor">
      <div className="path-header-card">
        <div>
          <span className="eyebrow">Walking Path · <span className="tabular-nums">{ordered.length}</span> Stops</span>
          <h2>{activeStore?.name || "Store"}</h2>
          <p className="muted-sm">
            Arrange aisles in the order you walk them. Tap any name to rename, or drag the grip and use arrows to reorder.
          </p>
        </div>
        <div className="path-header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onReorderAisles(activeStore.id, reverseAisles(ordered))}
            disabled={ordered.length < 2}
          >
            <IconSwap size={16} />
            <span>Reverse Path</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setNewStoreModalOpen(true)}
          >
            <IconPlus size={16} />
            <span>New Store</span>
          </button>
        </div>
      </div>

      <div ref={listRef} className="aisle-editor-list" role="list">
        {ordered.map((aisle, idx) => {
          const isSource = dragState?.fromIndex === idx;
          const showInsertBefore =
            dragState &&
            dragState.insertionIndex === idx &&
            dragState.insertionIndex !== dragState.fromIndex &&
            dragState.insertionIndex !== dragState.fromIndex + 1;
          const showInsertAfterLast =
            dragState &&
            idx === ordered.length - 1 &&
            dragState.insertionIndex === ordered.length &&
            dragState.fromIndex !== ordered.length - 1;

          return (
            <React.Fragment key={aisle.id}>
              {showInsertBefore && (
                <div className="path-drop-line" aria-hidden="true" data-testid="path-drop-line" />
              )}
              <div
                role="listitem"
                data-path-row-idx={idx}
                data-aisle-name={aisle.name}
                className={`aisle-editor-row ${isSource ? "dragging" : ""}`}
              >
                <button
                  type="button"
                  className="drag-handle path-drag-handle"
                  data-testid={`path-drag-handle-${idx}`}
                  aria-label={`Drag ${aisle.name} to reorder`}
                  title="Drag to reorder aisle"
                  onPointerDown={(e) => handleDragPointerDown(e, aisle, idx)}
                  disabled={ordered.length < 2}
                >
                  <IconGrip size={16} />
                </button>
                <span className="aisle-step-num tabular-nums" style={{ backgroundColor: aisle.color || "#135E49" }}>
                  {idx + 1}
                </span>

                {editingAisleId === aisle.id ? (
                  <input
                    type="text"
                    className="text-input inline-edit"
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    onBlur={() => handleCommitEdit(aisle.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleCommitEdit(aisle.id);
                      if (e.key === "Escape") setEditingAisleId(null);
                    }}
                    autoFocus
                    maxLength={60}
                  />
                ) : (
                  <button
                    type="button"
                    className="aisle-editor-name"
                    onClick={() => handleStartEdit(aisle)}
                    title="Tap to rename aisle"
                  >
                    {aisle.name}
                  </button>
                )}

                <div className="aisle-row-controls">
                  <button
                    type="button"
                    className="aisle-ctrl-btn"
                    onClick={() => onReorderAisles(activeStore.id, moveAisle(ordered, idx, idx - 1))}
                    disabled={idx === 0}
                    aria-label={`Move ${aisle.name} up`}
                  >
                    <IconArrowUp size={16} />
                  </button>
                  <button
                    type="button"
                    className="aisle-ctrl-btn"
                    onClick={() => onReorderAisles(activeStore.id, moveAisle(ordered, idx, idx + 1))}
                    disabled={idx === ordered.length - 1}
                    aria-label={`Move ${aisle.name} down`}
                  >
                    <IconArrowDown size={16} />
                  </button>
                  <button
                    type="button"
                    className="aisle-ctrl-btn danger"
                    onClick={() => onDeleteAisle(aisle.id)}
                    disabled={ordered.length <= 1}
                    aria-label={`Remove ${aisle.name}`}
                  >
                    <IconTrash size={15} />
                  </button>
                </div>
              </div>
              {showInsertAfterLast && (
                <div className="path-drop-line" aria-hidden="true" data-testid="path-drop-line" />
              )}
            </React.Fragment>
          );
        })}
      </div>

      <form className="add-aisle-form" onSubmit={handleAddAisle}>
        <input
          type="text"
          className="text-input"
          placeholder="Add aisle (e.g. Wine & Beer)"
          value={newAisleName}
          onChange={(e) => setNewAisleName(e.target.value)}
          maxLength={60}
        />
        <button type="submit" className="btn btn-primary" disabled={!newAisleName.trim()}>
          <IconPlus size={16} />
          <span>Add</span>
        </button>
      </form>

      {stores.length > 1 && activeStore && (
        <div className="store-danger-row">
          <button
            type="button"
            className="text-btn danger"
            onClick={() => onDeleteStore(activeStore.id)}
          >
            <IconTrash size={15} />
            <span>Delete “{activeStore.name}” layout</span>
          </button>
        </div>
      )}

      {newStoreModalOpen && (
        <div className="modal-backdrop" onClick={() => setNewStoreModalOpen(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Create new store">
            <div className="sheet-header">
              <h2>New Store Layout</h2>
              <button type="button" className="sheet-close" onClick={() => setNewStoreModalOpen(false)} aria-label="Close">
                <IconX size={20} />
              </button>
            </div>
            <form className="sheet-form" onSubmit={handleCreateStoreSubmit}>
              <label className="field">
                <span>Store name</span>
                <input
                  type="text"
                  className="text-input"
                  placeholder="e.g. Trader Joe's, Wegmans, Publix"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  maxLength={60}
                  required
                />
              </label>

              <label className="field">
                <span>Starting template</span>
                <select
                  className="text-input"
                  value={templateKey}
                  onChange={(e) => setTemplateKey(e.target.value)}
                >
                  <option value="aldi">Clone Aldi (13-aisle walking path)</option>
                  <option value="standard">Clone Standard Grocery (11 aisles)</option>
                  <option value="costco">Clone Costco (10 aisles)</option>
                  <option value="target">Clone Target (10 aisles)</option>
                  <option value="blank">Start blank (3 starter aisles)</option>
                </select>
              </label>

              <div className="sheet-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setNewStoreModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={!storeName.trim()}>
                  Create Store
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {dragState &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={ghostRef}
            className="path-drag-ghost"
            style={{
              left: `${Math.round(dragState.rowLeft)}px`,
              width: `${Math.round(dragState.rowWidth)}px`,
              transform: `translate3d(0, ${Math.round(dragState.initialY - dragState.offsetY)}px, 0) scale(1.02)`,
            }}
            aria-hidden="true"
            data-testid="path-drag-ghost"
          >
            <span className="drag-handle path-drag-handle">
              <IconGrip size={16} />
            </span>
            <span
              className="aisle-step-num tabular-nums"
              style={{ backgroundColor: dragState.aisle.color || "#135E49" }}
            >
              {dragState.stepNum}
            </span>
            <span className="aisle-editor-name">{dragState.aisle.name}</span>
          </div>,
          document.body
        )}
    </div>
  );
}
