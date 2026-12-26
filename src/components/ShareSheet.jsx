import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { formatListAsText } from "../lib/shareFormat.js";
import { IconX, IconCopy, IconShare, IconCheck } from "./Icons.jsx";

export function ShareSheet({
  activeList,
  activeStore,
  items,
  storeAisles,
  overrides,
  household,
  onOpenFamily,
  onClose,
}) {
  const [includeChecked, setIncludeChecked] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const formatted = useMemo(
    () =>
      formatListAsText({
        listName: activeList?.name,
        storeName: activeStore?.name,
        items,
        aisles: storeAisles,
        overrides,
        storeId: activeStore?.id,
        includeChecked,
      }),
    [activeList, activeStore, items, storeAisles, overrides, includeChecked]
  );

  const inviteUrl = household?.invite_code
    ? `${window.location.origin}${import.meta.env.BASE_URL || "/"}?join=${household.invite_code}`
    : "";

  async function copyValue(value, setter) {
    try {
      await navigator.clipboard.writeText(value);
      setter(true);
      setTimeout(() => setter(false), 1800);
    } catch {
      // Fallback textarea copy
      const ta = document.createElement("textarea");
      ta.value = value;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setter(true);
      setTimeout(() => setter(false), 1800);
    }
  }

  async function handleWebShare(title, text, url) {
    if (navigator.share) {
      try {
        await navigator.share({ title, text, ...(url ? { url } : {}) });
        return;
      } catch {
        // User cancelled or fallback to copy
      }
    }
    copyValue(url || text, url ? setCopiedLink : setCopiedText);
  }

  const modal = (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Share grocery list">
        <div className="sheet-header">
          <h2>Share</h2>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Close">
            <IconX size={20} />
          </button>
        </div>

        <div className="share-block">
          <div className="share-block-title">
            <span className="eyebrow">Live Family Sync</span>
          </div>
          {household?.invite_code ? (
            <div className="invite-card">
              <div className="invite-code-row">
                <div>
                  <span className="muted-sm">{household.name}</span>
                  <div className="invite-code">{household.invite_code}</div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => copyValue(household.invite_code, setCopiedCode)}
                >
                  {copiedCode ? <IconCheck size={16} /> : <IconCopy size={16} />}
                  <span>{copiedCode ? "Copied" : "Code"}</span>
                </button>
              </div>
              <div className="invite-link-actions">
                <button
                  type="button"
                  className="btn btn-primary full-width"
                  onClick={() =>
                    handleWebShare(
                      `Join ${household.name} on GroceryRun`,
                      `Use invite code ${household.invite_code} to share our live grocery list:`,
                      inviteUrl
                    )
                  }
                >
                  <IconShare size={16} />
                  <span>{copiedLink ? "Link Copied!" : "Share Invite Link"}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => copyValue(inviteUrl, setCopiedLink)}
                >
                  <IconCopy size={16} />
                </button>
              </div>
            </div>
          ) : (
            <div className="notice-box info">
              <p>Sign in on the Family tab to sync lists in real time across phones with a 6-character invite code.</p>
              <button
                type="button"
                className="btn btn-primary"
                style={{ marginTop: 8 }}
                onClick={() => {
                  onClose();
                  onOpenFamily();
                }}
              >
                Set Up Family Sync
              </button>
            </div>
          )}
        </div>

        <div className="share-block">
          <div className="share-block-title">
            <span className="eyebrow">Text List ({activeStore?.name || "Store"} Order)</span>
            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={includeChecked}
                onChange={(e) => setIncludeChecked(e.target.checked)}
              />
              <span>Include cart</span>
            </label>
          </div>
          <pre className="share-preview">{formatted}</pre>
          <div className="sheet-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => copyValue(formatted, setCopiedText)}
            >
              {copiedText ? <IconCheck size={16} /> : <IconCopy size={16} />}
              <span>{copiedText ? "Copied!" : "Copy Text"}</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => handleWebShare(activeList?.name || "GroceryRun List", formatted)}
            >
              <IconShare size={16} />
              <span>Share Text</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modal, document.body) : modal;
}
