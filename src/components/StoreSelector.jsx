import React from "react";
import { IconPlus } from "./Icons.jsx";

const STORE_BADGE_COLORS = {
  aldi: "#00539F",
  costco: "#C8102E",
  target: "#CC0000",
  standard: "#135E49",
  "trader joe's": "#A83A28",
  wegmans: "#1E3A5F",
  publix: "#3E8E2E",
  walmart: "#0071CE",
  whole: "#00674B",
};

function getStoreColor(storeName = "") {
  const lower = String(storeName).toLowerCase();
  for (const [needle, color] of Object.entries(STORE_BADGE_COLORS)) {
    if (lower.includes(needle)) return color;
  }
  return "#135E49";
}

export function StoreSelector({ stores, activeStoreId, onSelectStore, onAddStore }) {
  return (
    <div className="store-selector" role="tablist" aria-label="Choose store layout">
      {stores.map((store) => {
        const active = store.id === activeStoreId;
        const badge = (store.icon || store.name?.charAt(0) || "S").slice(0, 2);
        const accent = getStoreColor(store.name);
        return (
          <button
            key={store.id}
            type="button"
            role="tab"
            aria-selected={active}
            className={`store-pill ${active ? "active" : ""}`}
            onClick={() => onSelectStore(store.id)}
          >
            <span
              className="store-badge"
              style={active ? { backgroundColor: "rgba(255,255,255,0.22)", color: "#fff" } : { backgroundColor: `${accent}1A`, color: accent }}
              aria-hidden="true"
            >
              {badge}
            </span>
            <span>{store.name}</span>
          </button>
        );
      })}
      <button
        type="button"
        className="store-pill store-pill-add"
        onClick={onAddStore}
        aria-label="Add new store"
      >
        <IconPlus size={15} />
        <span>New Store</span>
      </button>
    </div>
  );
}
