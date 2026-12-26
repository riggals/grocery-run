import React, { useState } from "react";
import { sortAisles, moveAisle, reverseAisles } from "../lib/pathSort.js";
import { AISLE_COLORS } from "../lib/storeTemplates.js";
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
  const [dragIndex, setDragIndex] = useState(null);

  const [storeName, setStoreName] = useState("");
  const [templateKey, setTemplateKey] = useState("aldi");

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
            Arrange aisles in the order you walk them. Tap any name to rename, or drag and use arrows to reorder.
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

      <div className="aisle-editor-list" role="list">
        {ordered.map((aisle, idx) => (
          <div
            key={aisle.id}
            role="listitem"
            className={`aisle-editor-row ${dragIndex === idx ? "dragging" : ""}`}
            draggable
            onDragStart={() => setDragIndex(idx)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragIndex !== null && dragIndex !== idx) {
                onReorderAisles(activeStore.id, moveAisle(ordered, dragIndex, idx));
              }
              setDragIndex(null);
            }}
            onDragEnd={() => setDragIndex(null)}
          >
            <span className="drag-handle" aria-hidden="true">
              <IconGrip size={14} />
            </span>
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
        ))}
      </div>

      <form className="add-aisle-form" onSubmit={handleAddAisle}>
        <input
          type="text"
          className="text-input"
          placeholder="Add aisle (e.g. Organic Wall, Wine & Beer)"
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
    </div>
  );
}
