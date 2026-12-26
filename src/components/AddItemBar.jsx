import React, { useMemo, useRef, useState } from "react";
import { parseItemInput, categorizeItem } from "../lib/categorizer.js";
import {
  resolveAisleForItem,
  resolveOverrideForItem,
  resolveSpotForItem,
} from "../lib/pathSort.js";
import { buildItemSuggestions } from "../lib/search.js";
import { processAndStoreItemImage } from "../lib/imageUpload.js";
import { AreaPicker } from "./AreaPicker.jsx";
import {
  IconBarcode,
  IconCamera,
  IconImage,
  IconMapPin,
  IconPlus,
  IconX,
} from "./Icons.jsx";

export function AddItemBar({
  store,
  storeAisles,
  overrides,
  storeId,
  allItems = [],
  customBarcodes = [],
  isCloud = false,
  householdId = null,
  supabaseClient = null,
  onAddItem,
  onOpenScanner,
  onNotify,
}) {
  const [text, setText] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [manualAisleId, setManualAisleId] = useState("");
  const [spot, setSpot] = useState("");
  const [spotTouched, setSpotTouched] = useState(false);
  const [imageUrl, setImageUrl] = useState(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [selectedBarcode, setSelectedBarcode] = useState(null);
  const [selectedNote, setSelectedNote] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showPhotoChoices, setShowPhotoChoices] = useState(false);

  const cameraInputRef = useRef(null);
  const libraryInputRef = useRef(null);
  const nameInputRef = useRef(null);

  const parsed = useMemo(() => {
    const p = parseItemInput(text);
    if (!p.name) return null;
    const cat = categorizeItem(p.name);
    const override = resolveOverrideForItem({ name: p.name }, overrides, storeId);
    const autoAisle = resolveAisleForItem(
      { name: p.name, category_key: cat },
      storeAisles,
      overrides,
      storeId
    );
    const autoSpot = resolveSpotForItem({ name: p.name }, overrides, storeId);
    return { ...p, category_key: cat, override, autoAisle, autoSpot };
  }, [text, storeAisles, overrides, storeId]);

  const effectiveAisleId =
    manualAisleId || parsed?.autoAisle?.id || storeAisles?.[0]?.id || "";
  const effectiveAisle =
    storeAisles.find((a) => a.id === effectiveAisleId) || parsed?.autoAisle || storeAisles?.[0] || null;
  const effectiveSpot = spotTouched ? spot : parsed?.autoSpot || spot;

  const hintTag = manualAisleId
    ? "Chosen"
    : parsed?.override
      ? "Saved"
      : parsed?.autoAisle
        ? "Auto"
        : "";

  const suggestions = useMemo(() => {
    if (!text.trim() || !showSuggestions) return [];
    return buildItemSuggestions({
      query: text,
      items: allItems,
      barcodes: customBarcodes,
      overrides,
      storeAisles,
      storeId,
      limit: 6,
    });
  }, [text, showSuggestions, allItems, customBarcodes, overrides, storeAisles, storeId]);

  const showTray =
    expanded || Boolean(text.trim()) || Boolean(manualAisleId) || Boolean(spot.trim()) || Boolean(imageUrl);

  function resetComposer() {
    setText("");
    setManualAisleId("");
    setSpot("");
    setSpotTouched(false);
    setImageUrl(null);
    setSelectedBarcode(null);
    setSelectedNote("");
    setShowSuggestions(false);
    setShowPhotoChoices(false);
  }

  function handleSelectSuggestion(suggestion) {
    const qtyPrefix = suggestion.quantity ? `${suggestion.quantity} ` : "";
    setText(`${qtyPrefix}${suggestion.name}`);
    if (suggestion.aisle?.id) setManualAisleId(suggestion.aisle.id);
    if (suggestion.spot) {
      setSpot(suggestion.spot);
      setSpotTouched(true);
    } else {
      setSpot("");
      setSpotTouched(false);
    }
    if (suggestion.image_url) setImageUrl(suggestion.image_url);
    if (suggestion.barcode) setSelectedBarcode(suggestion.barcode);
    if (suggestion.note) setSelectedNote(suggestion.note);
    setShowSuggestions(false);
    setExpanded(true);
    nameInputRef.current?.focus();
  }

  async function handleFileSelected(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    setShowPhotoChoices(false);
    if (!file) return;

    setImageLoading(true);
    setExpanded(true);
    try {
      const res = await processAndStoreItemImage({
        file,
        isCloud,
        householdId,
        supabaseClient,
      });
      setImageUrl(res.imageUrl);
    } catch (err) {
      onNotify?.(err?.message || "Could not attach photo");
    } finally {
      setImageLoading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    const p = parseItemInput(text);
    if (!p.name) return;

    const chosenAisleId = effectiveAisleId || null;
    const trimmedSpot = String(effectiveSpot || "").trim();

    onAddItem({
      name: p.name,
      quantity: p.quantity,
      note: selectedNote || "",
      category_key: categorizeItem(p.name),
      barcode: selectedBarcode || null,
      aisleId: chosenAisleId,
      spot: trimmedSpot,
      image_url: imageUrl || null,
      rememberArea: Boolean(chosenAisleId),
    });
    resetComposer();
  }

  return (
    <div className="add-bar-wrap">
      <form className={`add-composer ${showTray ? "is-expanded" : ""}`} onSubmit={handleSubmit}>
        <div className="add-bar">
          <input
            ref={nameInputRef}
            type="text"
            className="add-input"
            placeholder="Add item (e.g. 2 gal Milk, Bananas)"
            value={text}
            onFocus={() => {
              setExpanded(true);
              if (text.trim()) setShowSuggestions(true);
            }}
            onChange={(e) => {
              const val = e.target.value;
              setText(val);
              setExpanded(true);
              setShowSuggestions(Boolean(val.trim()));
              if (!val.trim()) {
                setSelectedBarcode(null);
                setSelectedNote("");
              }
            }}
            enterKeyHint="done"
            aria-label="Add grocery item"
            autoComplete="off"
          />
          <button
            type="button"
            className="scan-btn"
            onClick={onOpenScanner}
            aria-label="Scan barcode"
            title="Scan barcode"
          >
            <IconBarcode size={20} />
            <span className="scan-label">Scan</span>
          </button>
        </div>

        {/* Autocomplete suggestions dropdown */}
        {suggestions.length > 0 && (
          <div className="suggest-dropdown" role="listbox" aria-label="Item suggestions">
            {suggestions.map((s) => (
              <button
                key={s.key}
                type="button"
                role="option"
                className="suggest-item"
                onClick={() => handleSelectSuggestion(s)}
              >
                {s.image_url ? (
                  <img src={s.image_url} alt="" className="suggest-thumb" />
                ) : (
                  <span
                    className="suggest-dot-wrap"
                    aria-hidden="true"
                  >
                    <span
                      className="aisle-dot"
                      style={{ backgroundColor: s.aisle?.color || "#15614B" }}
                    />
                  </span>
                )}
                <span className="suggest-body">
                  <span className="suggest-name">
                    {s.name}
                    {s.quantity && <span className="suggest-qty">{s.quantity}</span>}
                  </span>
                  <span className="suggest-meta">
                    {s.aisle?.name && (
                      <span className="suggest-area">{s.aisle.name}</span>
                    )}
                    {s.spot && (
                      <span className="suggest-spot">· {s.spot}</span>
                    )}
                    {s.source === "barcode" && (
                      <span className="barcode-tag">Saved</span>
                    )}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Inline Area, Spot, Photo & Add tray */}
        {showTray && (
          <div className="add-tray" data-testid="add-item-tray">
            <div className="add-tray-row">
              <AreaPicker
                aisles={storeAisles}
                value={effectiveAisleId}
                onChange={(id) => setManualAisleId(id)}
                storeName={store?.name}
                variant="chip"
                hintTag={hintTag}
                ariaLabel={`Area for new item: ${effectiveAisle?.name || "Choose area"}`}
              />

              <div className="add-spot-wrap">
                <IconMapPin size={14} />
                <input
                  type="text"
                  className="add-spot-input"
                  placeholder="Spot (e.g. Back wall)"
                  value={effectiveSpot}
                  onChange={(e) => {
                    setSpot(e.target.value);
                    setSpotTouched(true);
                  }}
                  maxLength={80}
                  aria-label="Spot or location detail"
                />
              </div>
            </div>

            <div className="add-tray-actions">
              <div className="add-photo-controls">
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only-input"
                  onChange={handleFileSelected}
                  tabIndex={-1}
                />
                <input
                  ref={libraryInputRef}
                  type="file"
                  accept="image/*"
                  className="sr-only-input"
                  onChange={handleFileSelected}
                  tabIndex={-1}
                />

                {imageUrl ? (
                  <div className="add-photo-preview">
                    <img src={imageUrl} alt="Item preview" className="add-photo-thumb" />
                    <button
                      type="button"
                      className="add-photo-remove"
                      onClick={() => setImageUrl(null)}
                      aria-label="Remove attached photo"
                    >
                      <IconX size={13} />
                    </button>
                  </div>
                ) : (
                  <div className="add-photo-btn-group">
                    <button
                      type="button"
                      className="photo-pill-btn"
                      onClick={() => setShowPhotoChoices((v) => !v)}
                      disabled={imageLoading}
                      aria-expanded={showPhotoChoices}
                      aria-label="Add photo"
                    >
                      <IconCamera size={15} />
                      <span>{imageLoading ? "Saving…" : "Photo"}</span>
                    </button>
                    {showPhotoChoices && (
                      <div className="photo-choice-inline">
                        <button
                          type="button"
                          className="photo-sub-btn"
                          onClick={() => cameraInputRef.current?.click()}
                        >
                          <IconCamera size={14} />
                          <span>Camera</span>
                        </button>
                        <button
                          type="button"
                          className="photo-sub-btn"
                          onClick={() => libraryInputRef.current?.click()}
                        >
                          <IconImage size={14} />
                          <span>Library</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="add-tray-submit-wrap">
                {!text.trim() && (
                  <button
                    type="button"
                    className="add-collapse-btn"
                    onClick={() => {
                      resetComposer();
                      setExpanded(false);
                    }}
                  >
                    Done
                  </button>
                )}
                <button
                  type="submit"
                  className="add-confirm-btn"
                  disabled={!text.trim() || imageLoading}
                  aria-label="Add item to list"
                >
                  <IconPlus size={16} />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
