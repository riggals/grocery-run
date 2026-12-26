import React, { useMemo, useRef, useState } from "react";
import { parseItemInput, categorizeItem } from "../lib/categorizer.js";
import {
  resolveAisleForItem,
  resolveOverrideForItem,
  resolveSpotForItem,
} from "../lib/pathSort.js";
import { parsePriceInput, resolvePriceForItem } from "../lib/price.js";
import { buildItemSuggestions } from "../lib/search.js";
import { processAndStoreItemImage } from "../lib/imageUpload.js";
import { AreaPicker } from "./AreaPicker.jsx";
import { ItemThumbnail } from "./ItemThumbnail.jsx";
import {
  IconBarcode,
  IconCamera,
  IconClipboard,
  IconImage,
  IconMapPin,
  IconMic,
  IconPlus,
  IconStar,
  IconX,
} from "./Icons.jsx";

function getSpeechRecognitionCtor() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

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
  inputRef = null,
  staplesCount = 0,
  onAddItem,
  onVoiceAdd,
  onOpenScanner,
  onOpenStaples,
  onOpenBulkImport,
  onNotify,
}) {
  const [text, setText] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [manualAisleId, setManualAisleId] = useState("");
  const [spot, setSpot] = useState("");
  const [spotTouched, setSpotTouched] = useState(false);
  const [priceText, setPriceText] = useState("");
  const [priceTouched, setPriceTouched] = useState(false);
  const [imageUrl, setImageUrl] = useState(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [selectedBarcode, setSelectedBarcode] = useState(null);
  const [selectedNote, setSelectedNote] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showPhotoChoices, setShowPhotoChoices] = useState(false);
  const [listening, setListening] = useState(false);

  const cameraInputRef = useRef(null);
  const libraryInputRef = useRef(null);
  const localInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const nameInputRef = inputRef || localInputRef;

  const speechSupported = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);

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
    const autoPrice = resolvePriceForItem({ name: p.name }, overrides, storeId);
    return { ...p, category_key: cat, override, autoAisle, autoSpot, autoPrice };
  }, [text, storeAisles, overrides, storeId]);

  const effectiveAisleId =
    manualAisleId || parsed?.autoAisle?.id || storeAisles?.[0]?.id || "";
  const effectiveAisle =
    storeAisles.find((a) => a.id === effectiveAisleId) || parsed?.autoAisle || storeAisles?.[0] || null;
  const effectiveSpot = spotTouched ? spot : parsed?.autoSpot || spot;
  const effectivePriceText = priceTouched
    ? priceText
    : parsed?.autoPrice !== null && parsed?.autoPrice !== undefined
      ? parsed.autoPrice.toFixed(2)
      : priceText;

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
    expanded ||
    Boolean(text.trim()) ||
    Boolean(manualAisleId) ||
    Boolean(spot.trim()) ||
    Boolean(priceText.trim()) ||
    Boolean(imageUrl);

  function resetComposer() {
    setText("");
    setManualAisleId("");
    setSpot("");
    setSpotTouched(false);
    setPriceText("");
    setPriceTouched(false);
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
    const savedPrice = resolvePriceForItem({ name: suggestion.name }, overrides, storeId);
    if (savedPrice !== null) {
      setPriceText(savedPrice.toFixed(2));
      setPriceTouched(true);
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
      onNotify?.("Photo attached!");
    } catch (err) {
      onNotify?.(err?.message || "Could not attach photo");
    } finally {
      setImageLoading(false);
    }
  }

  function handleToggleVoice() {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const SpeechRecognition = getSpeechRecognitionCtor();
    if (!SpeechRecognition) {
      onNotify?.("Voice input isn’t supported in this browser.");
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = "en-US";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognitionRef.current = recognition;

      recognition.onstart = () => setListening(true);
      recognition.onend = () => setListening(false);
      recognition.onerror = (event) => {
        setListening(false);
        if (event?.error === "not-allowed") {
          onNotify?.("Microphone permission denied.");
        } else if (event?.error !== "no-speech" && event?.error !== "aborted") {
          onNotify?.("Couldn’t catch that — try again.");
        }
      };
      recognition.onresult = (event) => {
        const transcript = event?.results?.[0]?.[0]?.transcript || "";
        if (transcript.trim()) {
          onVoiceAdd?.(transcript.trim());
        }
      };

      recognition.start();
    } catch {
      setListening(false);
      onNotify?.("Could not start voice input.");
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    const p = parseItemInput(text);
    if (!p.name) return;

    const chosenAisleId = effectiveAisleId || null;
    const trimmedSpot = String(effectiveSpot || "").trim();
    const parsedPrice = parsePriceInput(effectivePriceText);

    onAddItem({
      name: p.name,
      quantity: p.quantity,
      note: selectedNote || "",
      category_key: categorizeItem(p.name),
      barcode: selectedBarcode || null,
      aisleId: chosenAisleId,
      spot: trimmedSpot,
      price: parsedPrice,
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

        {/* Autocomplete suggestions dropdown with visual thumbnails */}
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
                <ItemThumbnail item={s} size="sm" />
                <span className="suggest-body">
                  <span className="suggest-name">
                    {s.name}
                    {s.quantity && <span className="suggest-qty tabular-nums">{s.quantity}</span>}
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

        {/* Inline Area, Spot, Price, Photo & Add tray */}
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
                <IconMapPin size={15} />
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

              <div className="add-price-wrap">
                <span className="add-price-prefix" aria-hidden="true">$</span>
                <input
                  type="text"
                  inputMode="decimal"
                  className="add-price-input tabular-nums"
                  placeholder="Est."
                  value={effectivePriceText}
                  onChange={(e) => {
                    setPriceText(e.target.value);
                    setPriceTouched(true);
                  }}
                  maxLength={8}
                  aria-label="Estimated price (optional)"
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
                    <img src={imageUrl} alt="Attached item preview" className="add-photo-thumb" />
                    <span className="add-photo-caption">Photo ready</span>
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
                      className={`photo-pill-btn ${showPhotoChoices ? "is-active" : ""}`}
                      onClick={() => setShowPhotoChoices((v) => !v)}
                      disabled={imageLoading}
                      aria-expanded={showPhotoChoices}
                      aria-label="Add photo"
                    >
                      <IconCamera size={16} />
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

      {/* Slim quick-action strip (Hick's Law + Progressive Disclosure) */}
      <div className="quick-action-row" aria-label="Quick add tools">
        <button
          type="button"
          className="action-chip"
          onClick={onOpenStaples}
          data-testid="open-staples-btn"
        >
          <IconStar size={14} filled />
          <span>Staples</span>
          {staplesCount > 0 && (
            <span className="action-chip-badge tabular-nums">{staplesCount}</span>
          )}
        </button>

        <button
          type="button"
          className="action-chip"
          onClick={onOpenBulkImport}
          data-testid="open-bulk-import-btn"
        >
          <IconClipboard size={14} />
          <span>Paste List</span>
        </button>

        {speechSupported && (
          <button
            type="button"
            className={`action-chip ${listening ? "is-listening" : ""}`}
            onClick={handleToggleVoice}
            aria-pressed={listening}
            data-testid="voice-add-btn"
          >
            <IconMic size={14} />
            <span>{listening ? "Listening…" : "Voice"}</span>
          </button>
        )}
      </div>
    </div>
  );
}
