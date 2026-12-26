import React, { useEffect, useMemo, useRef, useState } from "react";
import { sortAisles } from "../lib/pathSort.js";
import { filterAisles } from "../lib/search.js";
import { IconCheck, IconChevronDown, IconSearch, IconX } from "./Icons.jsx";

export function AreaPicker({
  aisles = [],
  value,
  onChange,
  storeName,
  label = "Area",
  variant = "field", // "field" | "chip"
  hintTag = "",
  disabled = false,
  ariaLabel,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchInputRef = useRef(null);

  const ordered = useMemo(() => sortAisles(aisles), [aisles]);
  const selectedIndex = ordered.findIndex((a) => a.id === value);
  const selected = selectedIndex >= 0 ? ordered[selectedIndex] : ordered[0] || null;

  const filtered = useMemo(() => filterAisles(ordered, query), [ordered, query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    const timer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 30);
    return () => clearTimeout(timer);
  }, [open]);

  function handleSelect(aisleId) {
    onChange?.(aisleId);
    setOpen(false);
  }

  return (
    <>
      {variant === "chip" ? (
        <button
          type="button"
          className="area-chip-btn"
          onClick={() => setOpen(true)}
          disabled={disabled || ordered.length === 0}
          aria-label={ariaLabel || `Select store area: ${selected?.name || "Choose area"}`}
          data-testid="add-area-picker-trigger"
        >
          <span
            className="aisle-dot"
            style={{ backgroundColor: selected?.color || "#15614B" }}
          />
          <span className="area-chip-text">
            {selected ? selected.name : "Choose area"}
          </span>
          {hintTag && <span className="area-chip-tag">{hintTag}</span>}
          <IconChevronDown size={15} />
        </button>
      ) : (
        <button
          type="button"
          className="area-field-btn"
          onClick={() => setOpen(true)}
          disabled={disabled || ordered.length === 0}
          aria-label={ariaLabel || `${label}: ${selected?.name || "Choose area"}`}
        >
          <span className="area-field-left">
            <span
              className="aisle-dot"
              style={{ backgroundColor: selected?.color || "#15614B" }}
            />
            <span className="area-field-name">
              {selected
                ? `${selectedIndex >= 0 ? selectedIndex + 1 : 1}. ${selected.name}`
                : "Choose area"}
            </span>
          </span>
          <IconChevronDown size={18} />
        </button>
      )}

      {open && (
        <div
          className="modal-backdrop area-picker-backdrop"
          onClick={(e) => {
            e.stopPropagation();
            setOpen(false);
          }}
        >
          <div
            className="sheet area-picker-sheet"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label={`Choose area at ${storeName || "store"}`}
          >
            <div className="sheet-header">
              <h2>Area at {storeName || "this store"}</h2>
              <button
                type="button"
                className="sheet-close"
                onClick={() => setOpen(false)}
                aria-label="Close area picker"
              >
                <IconX size={20} />
              </button>
            </div>

            <div className="area-search-wrap">
              <IconSearch size={17} />
              <input
                ref={searchInputRef}
                type="text"
                className="area-search-input"
                placeholder="Search areas (e.g. dairy, frozen)…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search store areas"
              />
              {query && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => setQuery("")}
                  aria-label="Clear area search"
                >
                  <IconX size={15} />
                </button>
              )}
            </div>

            <div className="area-option-list" role="listbox" aria-label="Store areas">
              {filtered.length === 0 ? (
                <div className="area-empty">
                  No areas match “{query}”
                </div>
              ) : (
                filtered.map((aisle) => {
                  const posIdx = ordered.findIndex((a) => a.id === aisle.id);
                  const isSelected = selected?.id === aisle.id;
                  return (
                    <button
                      key={aisle.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`area-option ${isSelected ? "selected" : ""}`}
                      onClick={() => handleSelect(aisle.id)}
                    >
                      <span
                        className="aisle-dot"
                        style={{ backgroundColor: aisle.color || "#15614B" }}
                      />
                      <span className="area-option-num">{posIdx + 1}</span>
                      <span className="area-option-name">{aisle.name}</span>
                      {isSelected && (
                        <span className="area-option-check" aria-hidden="true">
                          <IconCheck size={16} />
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
