import React, { useState } from "react";
import { IconChevronDown, IconShare, IconPlus, IconTrash, IconX } from "./Icons.jsx";

export function ListHeader({
  lists,
  activeList,
  remainingCount,
  checkedCount,
  isSynced,
  householdName,
  onSelectList,
  onCreateList,
  onDeleteList,
  onOpenShare,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [newListName, setNewListName] = useState("");

  function handleCreate(e) {
    e.preventDefault();
    const trimmed = newListName.trim();
    if (!trimmed) return;
    onCreateList(trimmed);
    setNewListName("");
    setMenuOpen(false);
  }

  return (
    <header className="app-header">
      <div className="header-top">
        <div className="brand-row">
          <div className="brand-mark" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 10h14l-1.5 9h-11L5 10z" />
              <path d="M8 10a4 4 0 0 1 8 0" />
              <path d="M9.5 14.5l1.6 1.6 3.4-3.4" />
            </svg>
          </div>
          <div className="header-title-wrap">
            <button
              type="button"
              className="list-switcher-btn"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
            >
              <span className="list-title">{activeList?.name || "Weekly Groceries"}</span>
              <IconChevronDown size={17} />
            </button>
            <div className="header-meta">
              <span className={`sync-dot ${isSynced ? "synced" : "local"}`} />
              <span>
                {isSynced ? householdName || "Synced" : "Local mode"} · {remainingCount} left
                {checkedCount > 0 ? `, ${checkedCount} in cart` : ""}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          className="icon-action-btn"
          onClick={onOpenShare}
          aria-label="Share list or household invite"
          title="Share list"
        >
          <IconShare size={19} />
          <span className="btn-label-desktop">Share</span>
        </button>
      </div>

      {menuOpen && (
        <div className="modal-backdrop" onClick={() => setMenuOpen(false)}>
          <div className="sheet list-picker-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-header">
              <h2>Your Lists</h2>
              <button type="button" className="sheet-close" onClick={() => setMenuOpen(false)} aria-label="Close">
                <IconX size={20} />
              </button>
            </div>

            <div className="list-picker-items">
              {lists.map((list) => {
                const active = list.id === activeList?.id;
                return (
                  <div key={list.id} className={`list-picker-row ${active ? "active" : ""}`}>
                    <button
                      type="button"
                      className="list-picker-select"
                      onClick={() => {
                        onSelectList(list.id);
                        setMenuOpen(false);
                      }}
                    >
                      <span className="list-picker-name">{list.name}</span>
                      {active && <span className="pill-tag">Active</span>}
                    </button>
                    {lists.length > 1 && (
                      <button
                        type="button"
                        className="icon-subtle-btn danger"
                        aria-label={`Delete ${list.name}`}
                        onClick={() => onDeleteList(list.id)}
                      >
                        <IconTrash size={17} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <form className="new-list-form" onSubmit={handleCreate}>
              <input
                type="text"
                className="text-input"
                placeholder="New list (e.g. Costco Run)"
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                maxLength={80}
              />
              <button type="submit" className="btn btn-primary" disabled={!newListName.trim()}>
                <IconPlus size={17} />
                <span>Create</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </header>
  );
}
