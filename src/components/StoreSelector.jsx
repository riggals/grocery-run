import React from "react";
import { IconPlus } from "./Icons.jsx";

export function StoreSelector({ stores, activeStoreId, onSelectStore, onAddStore }) {
  return (
    <div className="store-selector" role="tablist" aria-label="Choose store layout">
      {stores.map((store) => {
        const active = store.id === activeStoreId;
        const badge = (store.icon || store.name?.charAt(0) || "S").slice(0, 2);
        return (
          <button
            key={store.id}
            type="button"
            role="tab"
            aria-selected={active}
            className={`store-pill ${active ? "active" : ""}`}
            onClick={() => onSelectStore(store.id)}
          >
            <span className="store-badge" aria-hidden="true">{badge}</span>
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
