import React, { useRef, useState } from "react";
import { sortAisles } from "../lib/pathSort.js";
import { processAndStoreItemImage } from "../lib/imageUpload.js";
import { AreaPicker } from "./AreaPicker.jsx";
import { IconCamera, IconImage, IconTrash, IconX } from "./Icons.jsx";

export function ItemEditorSheet({
  item,
  currentAisleId,
  currentSpot = "",
  store,
  storeAisles,
  isCloud = false,
  householdId = null,
  supabaseClient = null,
  onSave,
  onDelete,
  onClose,
}) {
  const orderedAisles = sortAisles(storeAisles);
  const initialSpot = String(item?.spot || currentSpot || "").trim();

  const [name, setName] = useState(item?.name || "");
  const [quantity, setQuantity] = useState(item?.quantity || "");
  const [note, setNote] = useState(item?.note || "");
  const [spot, setSpot] = useState(initialSpot);
  const [imageUrl, setImageUrl] = useState(item?.image_url || null);
  const [imageBusy, setImageBusy] = useState(false);
  const [imageError, setImageError] = useState("");
  const [aisleId, setAisleId] = useState(currentAisleId || orderedAisles?.[0]?.id || "");
  const [rememberForStore, setRememberForStore] = useState(true);

  const cameraRef = useRef(null);
  const libraryRef = useRef(null);

  const aisleChanged = Boolean(aisleId && aisleId !== currentAisleId);
  const spotChanged = spot.trim() !== initialSpot;
  const locationChanged = aisleChanged || spotChanged;

  async function handleFileSelected(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImageBusy(true);
    setImageError("");
    try {
      const res = await processAndStoreItemImage({
        file,
        isCloud,
        householdId,
        supabaseClient,
      });
      setImageUrl(res.imageUrl);
    } catch (err) {
      setImageError(err?.message || "Could not upload photo");
    } finally {
      setImageBusy(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave({
      id: item.id,
      name: trimmed,
      quantity: quantity.trim(),
      note: note.trim(),
      spot: spot.trim(),
      image_url: imageUrl || null,
      aisleId: locationChanged ? aisleId : null,
      rememberForStore: locationChanged && rememberForStore,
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
          {/* Photo section */}
          <div className="editor-photo-card">
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only-input"
              onChange={handleFileSelected}
            />
            <input
              ref={libraryRef}
              type="file"
              accept="image/*"
              className="sr-only-input"
              onChange={handleFileSelected}
            />

            {imageUrl ? (
              <div className="editor-photo-preview-wrap">
                <img src={imageUrl} alt={name || "Item photo"} className="editor-photo-preview" />
                <div className="editor-photo-btns">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => cameraRef.current?.click()}
                    disabled={imageBusy}
                  >
                    <IconCamera size={15} />
                    <span>{imageBusy ? "Saving…" : "Retake"}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => libraryRef.current?.click()}
                    disabled={imageBusy}
                  >
                    <IconImage size={15} />
                    <span>Change</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-outline btn-sm"
                    onClick={() => setImageUrl(null)}
                    disabled={imageBusy}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <div className="editor-photo-empty">
                <span className="editor-photo-label">Photo (optional)</span>
                <div className="editor-photo-btns">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => cameraRef.current?.click()}
                    disabled={imageBusy}
                  >
                    <IconCamera size={15} />
                    <span>{imageBusy ? "Saving…" : "Take Photo"}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => libraryRef.current?.click()}
                    disabled={imageBusy}
                  >
                    <IconImage size={15} />
                    <span>Choose Photo</span>
                  </button>
                </div>
              </div>
            )}
            {imageError && <div className="notice-box warn">{imageError}</div>}
          </div>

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

          <div className="field-row two-col">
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
            <label className="field">
              <span>Spot (optional)</span>
              <input
                type="text"
                className="text-input"
                placeholder="e.g. Back wall"
                value={spot}
                onChange={(e) => setSpot(e.target.value)}
                maxLength={80}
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

          <div className="field">
            <span>Area at {store?.name || "this store"}</span>
            <AreaPicker
              aisles={orderedAisles}
              value={aisleId}
              onChange={setAisleId}
              storeName={store?.name}
              label={`Area at ${store?.name || "this store"}`}
            />
          </div>

          {locationChanged && (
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
            <button type="submit" className="btn btn-primary" disabled={!name.trim() || imageBusy}>
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
