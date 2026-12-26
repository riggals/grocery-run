import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { lookupBarcode, normalizeBarcode } from "../lib/barcode.js";
import {
  resolveAisleForItem,
  resolveSpotForItem,
  sortAisles,
  guessCategoryForAisle,
} from "../lib/pathSort.js";
import { categorizeItem } from "../lib/categorizer.js";
import { processAndStoreItemImage } from "../lib/imageUpload.js";
import { AreaPicker } from "./AreaPicker.jsx";
import { ItemThumbnail } from "./ItemThumbnail.jsx";
import { IconBarcode, IconCamera, IconCheck, IconImage, IconX } from "./Icons.jsx";

const SUPPORTED_FORMATS = ["upc_a", "upc_e", "ean_13", "ean_8", "code_128"];

export function BarcodeScannerSheet({
  store,
  storeAisles,
  overrides,
  customBarcodes,
  isCloud = false,
  householdId = null,
  supabaseClient = null,
  onAddScannedProduct,
  onClose,
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const html5ScannerRef = useRef(null);
  const handledRef = useRef(false);
  const cameraInputRef = useRef(null);
  const libraryInputRef = useRef(null);

  const [manualCode, setManualCode] = useState("");
  const [scanState, setScanState] = useState("idle"); // idle | camera | looking_up | confirm | error
  const [cameraStatus, setCameraStatus] = useState("Starting camera…");
  const [lookupMessage, setLookupMessage] = useState("");
  const [activeBarcode, setActiveBarcode] = useState("");

  // Confirmation card fields
  const [productName, setProductName] = useState("");
  const [brand, setBrand] = useState("");
  const [quantity, setQuantity] = useState("");
  const [spot, setSpot] = useState("");
  const [imageUrl, setImageUrl] = useState(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [aisleId, setAisleId] = useState(storeAisles?.[0]?.id || "");
  const [rememberBarcode, setRememberBarcode] = useState(true);
  const [sourceLabel, setSourceLabel] = useState("");

  const orderedAisles = sortAisles(storeAisles);

  async function stopCamera() {
    if (html5ScannerRef.current) {
      try {
        await html5ScannerRef.current.stop();
        await html5ScannerRef.current.clear();
      } catch {
        // Ignore cleanup errors
      }
      html5ScannerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  async function handleBarcodeDetected(rawCode) {
    const code = normalizeBarcode(rawCode);
    if (!code || handledRef.current) return;
    handledRef.current = true;
    await stopCamera();
    setActiveBarcode(code);
    setScanState("looking_up");
    setLookupMessage(`Looking up barcode ${code}…`);

    const res = await lookupBarcode(code, customBarcodes);
    if (res.status === "found" && res.product) {
      const p = res.product;
      setProductName(p.product_name || "");
      setBrand(p.brand || "");
      setQuantity(p.default_quantity || "");
      setImageUrl(p.image_url || null);
      setSourceLabel(res.source === "saved" ? "Saved in your household" : "Open Food Facts");
      const matched = resolveAisleForItem(
        { name: p.product_name, category_key: p.category_key },
        orderedAisles,
        overrides,
        store?.id
      );
      setAisleId(matched?.id || orderedAisles[0]?.id || "");
      setSpot(resolveSpotForItem({ name: p.product_name }, overrides, store?.id));
      setLookupMessage("");
      setScanState("confirm");
    } else if (res.status === "invalid") {
      setLookupMessage("Please enter a valid barcode (4–32 digits/characters).");
      handledRef.current = false;
      setScanState("idle");
    } else {
      setProductName("");
      setBrand("");
      setQuantity("");
      setImageUrl(null);
      setSpot("");
      setSourceLabel("New / store-brand item");
      setAisleId(orderedAisles[0]?.id || "");
      setLookupMessage(
        res.status === "error"
          ? res.error
          : "Not in Open Food Facts yet (common for Aldi store brands!). Enter it once below and we'll remember it forever."
      );
      setScanState("confirm");
    }
  }

  useEffect(() => {
    let cancelled = false;
    let rafId = null;

    async function startScanner() {
      const hasMedia =
        typeof navigator !== "undefined" &&
        navigator.mediaDevices &&
        typeof navigator.mediaDevices.getUserMedia === "function";
      if (!hasMedia) {
        setCameraStatus("Camera unavailable in this browser. Use manual barcode entry below.");
        setScanState("idle");
        return;
      }

      setScanState("camera");

      // Prefer native BarcodeDetector when supported
      if (typeof window !== "undefined" && "BarcodeDetector" in window) {
        try {
          const detector = new window.BarcodeDetector({ formats: SUPPORTED_FORMATS });
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: "environment" } },
            audio: false,
          });
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          streamRef.current = stream;
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            await videoRef.current.play();
          }
          setCameraStatus("Point rear camera at a barcode (UPC / EAN / CODE-128)");

          const scanLoop = async () => {
            if (cancelled || handledRef.current) return;
            if (videoRef.current && videoRef.current.readyState >= 2) {
              try {
                const hits = await detector.detect(videoRef.current);
                if (hits && hits.length > 0 && hits[0].rawValue) {
                  await handleBarcodeDetected(hits[0].rawValue);
                  return;
                }
              } catch {
                // Keep scanning
              }
            }
            rafId = requestAnimationFrame(scanLoop);
          };
          rafId = requestAnimationFrame(scanLoop);
          return;
        } catch (err) {
          if (cancelled) return;
          if (err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError")) {
            setCameraStatus("Camera permission denied. Enter the barcode manually below.");
            setScanState("idle");
            return;
          }
        }
      }

      // Fallback: dynamically load html5-qrcode
      try {
        setCameraStatus("Loading camera scanner…");
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import("html5-qrcode");
        if (cancelled) return;
        const scanner = new Html5Qrcode("groceryrun-qr-reader", {
          verbose: false,
          formatsToSupport: [
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.CODE_128,
          ],
        });
        html5ScannerRef.current = scanner;
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: (w, h) => ({ width: Math.max(50, Math.min(250, Math.floor(w * 0.72))), height: Math.max(50, Math.min(140, Math.floor(h * 0.46))) }) },
          (decodedText) => {
            handleBarcodeDetected(decodedText);
          },
          () => {}
        );
        if (!cancelled) {
          setCameraStatus("Point rear camera at a barcode");
        }
      } catch {
        if (!cancelled) {
          setCameraStatus("Couldn't open rear camera on this device. Enter the barcode manually below.");
          setScanState("idle");
        }
      }
    }

    startScanner();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      stopCamera();
    };
  }, []);

  async function handlePhotoSelected(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImageBusy(true);
    try {
      const res = await processAndStoreItemImage({
        file,
        isCloud,
        householdId,
        supabaseClient,
      });
      setImageUrl(res.imageUrl);
    } catch (err) {
      setLookupMessage(err?.message || "Could not attach photo");
    } finally {
      setImageBusy(false);
    }
  }

  function handleManualSubmit(e) {
    e.preventDefault();
    if (!manualCode.trim()) return;
    handleBarcodeDetected(manualCode);
  }

  function handleConfirmAdd(e) {
    e.preventDefault();
    const trimmed = productName.trim();
    if (!trimmed) return;
    const selectedAisle = orderedAisles.find((a) => a.id === aisleId);
    const derivedCat = selectedAisle ? guessCategoryForAisle(selectedAisle) : categorizeItem(trimmed);
    onAddScannedProduct({
      barcode: activeBarcode,
      product_name: trimmed,
      brand: brand.trim(),
      quantity: quantity.trim(),
      spot: spot.trim(),
      image_url: imageUrl || null,
      aisleId,
      category_key: derivedCat === "other" ? categorizeItem(trimmed) : derivedCat,
      rememberBarcode,
    });
    onClose();
  }

  const modal = (
    <div className="modal-backdrop scanner-backdrop" onClick={onClose}>
      <div className="sheet scanner-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Barcode scanner">
        <div className="sheet-header">
          <div className="scanner-title">
            <IconBarcode size={20} />
            <h2>Scan Barcode</h2>
          </div>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Close scanner">
            <IconX size={20} />
          </button>
        </div>

        {scanState !== "confirm" ? (
          <>
            <div className="camera-frame">
              <video ref={videoRef} className="camera-video" playsInline muted />
              <div id="groceryrun-qr-reader" className="html5-qr-host" />
              <div className="scan-reticle" aria-hidden="true" />
              {scanState === "looking_up" && (
                <div className="camera-overlay">{lookupMessage}</div>
              )}
            </div>
            <p className="camera-hint">{cameraStatus}</p>

            <form className="manual-barcode-form" onSubmit={handleManualSubmit}>
              <label className="field">
                <span>Or enter barcode manually</span>
                <div className="inline-input-btn">
                  <input
                    type="text"
                    inputMode="numeric"
                    className="text-input"
                    placeholder="e.g. 041498182342"
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value)}
                    maxLength={32}
                  />
                  <button type="submit" className="btn btn-primary" disabled={!manualCode.trim()}>
                    Look up
                  </button>
                </div>
              </label>
            </form>
            {lookupMessage && scanState !== "looking_up" && (
              <div className="notice-box warn">{lookupMessage}</div>
            )}
          </>
        ) : (
          <form className="sheet-form" onSubmit={handleConfirmAdd}>
            <div className="barcode-result-badge">
              <span className="pill-tag">{sourceLabel}</span>
              <code className="barcode-code">{activeBarcode}</code>
            </div>
            {lookupMessage && <div className="notice-box info">{lookupMessage}</div>}

            {/* Product photo preview & capture */}
            <div className="editor-photo-card">
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only-input"
                onChange={handlePhotoSelected}
              />
              <input
                ref={libraryInputRef}
                type="file"
                accept="image/*"
                className="sr-only-input"
                onChange={handlePhotoSelected}
              />
              <div className="editor-photo-preview-wrap">
                <ItemThumbnail
                  item={{ name: productName || "Product", category_key: categorizeItem(productName || ""), image_url: imageUrl }}
                  src={imageUrl}
                  alt={productName || "Scanned product"}
                  size="lg"
                />
                <div className="editor-photo-meta">
                  <span className="editor-photo-label">
                    {imageUrl ? "Product photo ready" : "Illustrated thumbnail"}
                  </span>
                  <span className="editor-photo-hint">
                    {imageUrl
                      ? "Remembered with this barcode for future scans."
                      : "Optional: snap the package so it's unmistakable."}
                  </span>
                  <div className="editor-photo-btns">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => cameraInputRef.current?.click()}
                      disabled={imageBusy}
                    >
                      <IconCamera size={15} />
                      <span>{imageBusy ? "Saving…" : imageUrl ? "Retake" : "Take Photo"}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => libraryInputRef.current?.click()}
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
            </div>

            <label className="field">
              <span>Product name</span>
              <input
                type="text"
                className="text-input"
                placeholder="e.g. Friendly Farms Whole Milk"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                maxLength={120}
                required
                autoFocus
              />
            </label>

            <div className="field-row two-col">
              <label className="field">
                <span>Quantity</span>
                <input
                  type="text"
                  className="text-input"
                  placeholder="e.g. 1 gal"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  maxLength={40}
                />
              </label>
              <label className="field">
                <span>Brand (optional)</span>
                <input
                  type="text"
                  className="text-input"
                  placeholder="e.g. Simply Nature"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  maxLength={80}
                />
              </label>
            </div>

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

            <label className="field">
              <span>Spot / location detail (optional)</span>
              <input
                type="text"
                className="text-input"
                placeholder="e.g. Back wall, Top shelf, End cap"
                value={spot}
                onChange={(e) => setSpot(e.target.value)}
                maxLength={80}
              />
            </label>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={rememberBarcode}
                onChange={(e) => setRememberBarcode(e.target.checked)}
              />
              <span>Remember this barcode &amp; photo for instant future scans</span>
            </label>

            <div className="sheet-actions">
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={!productName.trim() || imageBusy}>
                <IconCheck size={16} />
                <span>Add &amp; Remember</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modal, document.body) : modal;
}
