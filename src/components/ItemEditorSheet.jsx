import React, { useState } from "react";
import { sortAisles } from "../lib/pathSort.js";
import { IconX, IconTrash } from "./Icons.jsx";

export function ItemEditorSheet({
  item,
  currentAisleId,
  store,
  storeAisles,
  onSave,
  onDelete,
  onClose,
}) {
  const [name, setName] = useState(item?.name || "");
  const [quantity, setQuantity] = useState(item?.quantity || "");
  const [note, setNote] = useState(item?.note || "");
  const [aisleId, setAisleId] = useState(currentAisleId || storeAisles?.[0]?.id || "");
  const [rememberForStore, setRememberForStore] = useState(true);

  const orderedAisles = sortAisles(storeAisles);
  const aisleChanged = aisleId && aisleId !== currentAisleId;

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave({
      id: item.id,
      name: trimmed,
      quantity: quantity.trim(),
      note: note.trim(),
      aisleId: aisleChanged ? aisleId : null,
      rememberForStore: aisleChanged && rememberForStore,
      previousName: item.name,
    });
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Edit item">
        <div className="sheet-header">
          <h2>Edit Item</h2>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Close">
            <IconX size={20} />
          </button>
        </div>

        <form className="sheet-form" onSubmit={handleSubmit}>
          <label className="field">
            <span>Item name</span>
            <input
              type="text"
              className="text-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={120}
              required
            />
          </label>

          <div className="field-row">
            <label className="field">
              <span>Quantity</span>
              <input
                type="text"
                className="text-input"
                placeholder="e.g. 2 gal, 1 lb"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                maxLength={40}
              />
            </label>
          </div>

          <label className="field">
            <span>Note</span>
            <input
              type="text"
              className="text-input"
              placeholder="Brand, ripeness, preference…"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={240}
            />
          </label>

          <label className="field">
            <span>Aisle at {store?.name || "this store"}</span>
            <select
              className="text-input"
              value={aisleId}
              onChange={(e) => setAisleId(e.target.value)}
            >
              {orderedAisles.map((a, idx) => (
                <option key={a.id} value={a.id}>
                  {idx + 1}. {a.name}
                </option>
              ))}
            </select>
          </label>

          {aisleChanged && (
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={rememberForStore}
                onChange={(e) => setRememberForStore(e.target.checked)}
              />
              <span>Always put “{name.trim() || item.name}” here at {store?.name}</span>
            </label>
          )}

          <div className="sheet-actions">
            <button
              type="button"
              className="btn btn-danger-outline"
              onClick={() => {
                onDelete(item.id);
                onClose();
              }}
            >
              <IconTrash size={17} />
              <span>Delete</span>
            </button>
            <button type="submit" className="btn btn-primary" disabled={!name.trim()}>
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
