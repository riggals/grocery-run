import React, { useRef, useState } from "react";
import { sortAisles } from "../lib/pathSort.js";
import { parsePriceInput, stepQuantity } from "../lib/price.js";
import { processAndStoreItemImage } from "../lib/imageUpload.js";
import { AreaPicker } from "./AreaPicker.jsx";
import { ItemThumbnail } from "./ItemThumbnail.jsx";
import {
  IconCamera,
  IconImage,
  IconMinus,
  IconPlus,
  IconStar,
  IconTrash,
  IconX,
} from "./Icons.jsx";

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
  const initialPrice =
    item?.price !== null && item?.price !== undefined && item?.price !== ""
      ? Number(item.price).toFixed(2)
      : "";

  const [name, setName] = useState(item?.name || "");
  const [quantity, setQuantity] = useState(item?.quantity || "");
  const [priceText, setPriceText] = useState(initialPrice);
  const [isStaple, setIsStaple] = useState(Boolean(item?.is_staple));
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
  const priceChanged = priceText.trim() !== initialPrice;
  const locationChanged = aisleChanged || spotChanged || priceChanged;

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
    const parsedPrice = parsePriceInput(priceText);
    onSave({
      id: item.id,
      name: trimmed,
      quantity: quantity.trim(),
      note: note.trim(),
      spot: spot.trim(),
      price: parsedPrice,
      is_staple: isStaple,
      image_url: imageUrl || null,
      aisleId: locationChanged ? aisleId : null,
      rememberForStore: locationChanged && rememberForStore,
      previousName: item.name,
    });
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Edit item">
        <div className="sheet-header">
          <h2>Edit Item</h2>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Close">
            <IconX size={20} />
          </button>
        </div>

        <form className="sheet-form" onSubmit={handleSubmit}>
          {/* Photo Editor Card */}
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

            <div className="editor-photo-preview-wrap">
              <ItemThumbnail
                item={{ ...item, name: name || item?.name, image_url: imageUrl }}
                src={imageUrl}
                alt={name || "Item photo"}
                size="lg"
              />
              <div className="editor-photo-meta">
                <span className="editor-photo-label">
                  {imageUrl ? "Saved product photo" : "Illustrated thumbnail"}
                </span>
                <span className="editor-photo-hint">
                  {imageUrl
                    ? "Synced with your list rows."
                    : "Snap or pick a photo of the exact package."}
                </span>
                <div className="editor-photo-btns">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => cameraRef.current?.click()}
                    disabled={imageBusy}
                  >
                    <IconCamera size={15} />
                    <span>{imageBusy ? "Saving…" : imageUrl ? "Retake" : "Take Photo"}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => libraryRef.current?.click()}
                    disabled={imageBusy}
                  >
                    <IconImage size={15} />
                    <span>{imageUrl ? "Change" : "Library"}</span>
                  </button>
                  {imageUrl && (
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      onClick={() => setImageUrl(null)}
                      disabled={imageBusy}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>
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
            <div className="field">
              <span>Quantity</span>
              <div className="qty-stepper-wrap">
                <button
                  type="button"
                  className="qty-step-btn"
                  onClick={() => setQuantity((q) => stepQuantity(q, -1))}
                  aria-label="Decrease quantity"
                >
                  <IconMinus size={14} />
                </button>
                <input
                  type="text"
                  className="text-input qty-step-input tabular-nums"
                  placeholder="e.g. 2 gal"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  maxLength={40}
                />
                <button
                  type="button"
                  className="qty-step-btn"
                  onClick={() => setQuantity((q) => stepQuantity(q, 1))}
                  aria-label="Increase quantity"
                >
                  <IconPlus size={14} />
                </button>
              </div>
            </div>

            <label className="field">
              <span>Est. price ($)</span>
              <input
                type="text"
                inputMode="decimal"
                className="text-input tabular-nums"
                placeholder="Optional, e.g. 3.49"
                value={priceText}
                onChange={(e) => setPriceText(e.target.value)}
                maxLength={10}
              />
            </label>
          </div>

          <div className="field-row two-col">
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

            <div className="field">
              <span>Household Staple</span>
              <button
                type="button"
                className={`staple-toggle-btn ${isStaple ? "is-active" : ""}`}
                onClick={() => setIsStaple((v) => !v)}
                aria-pressed={isStaple}
              >
                <IconStar size={16} filled={isStaple} />
                <span>{isStaple ? "Pinned Staple" : "Pin as Staple"}</span>
              </button>
            </div>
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
              <span>Remember area, spot &amp; price for “{name.trim() || item.name}” at {store?.name}</span>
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
