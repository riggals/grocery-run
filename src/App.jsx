import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { loadLocalState, saveLocalState, uid } from "./lib/localStore.js";
import { STORE_TEMPLATES, AISLE_COLORS } from "./lib/storeTemplates.js";
import { categorizeItem, normalizeItemKey } from "./lib/categorizer.js";
import { resolveAisleForItem, sortAisles } from "./lib/pathSort.js";
import { parseBulkInput } from "./lib/bulkParser.js";
import { parsePriceInput } from "./lib/price.js";
import { buildStaplesCatalog } from "./lib/staples.js";
import { createUndoSnapshot, mergeRestoredItems } from "./lib/undo.js";
import { expandAisleInSet, toggleCollapsedSet } from "./lib/interactions.js";
import { supabase, isSupabaseConfigured } from "./lib/supabaseClient.js";
import {
  fetchMyHouseholds,
  createHousehold,
  joinHousehold,
  loadHouseholdData,
  migrateLocalItemsToHousehold,
  subscribeHouseholdRealtime,
  upsertItemStoreOverride,
  upsertCustomBarcode,
} from "./lib/syncService.js";
import { ListHeader } from "./components/ListHeader.jsx";
import { StoreSelector } from "./components/StoreSelector.jsx";
import { AddItemBar } from "./components/AddItemBar.jsx";
import { GroceryListView } from "./components/GroceryListView.jsx";
import { ItemEditorSheet } from "./components/ItemEditorSheet.jsx";
import { StorePathEditor } from "./components/StorePathEditor.jsx";
import { BarcodeScannerSheet } from "./components/BarcodeScannerSheet.jsx";
import { ShareSheet } from "./components/ShareSheet.jsx";
import { ErrorBoundary } from "./components/ErrorBoundary.jsx";
import { FamilySyncPanel } from "./components/FamilySyncSheet.jsx";
import { StaplesSheet } from "./components/StaplesSheet.jsx";
import { BulkImportSheet } from "./components/BulkImportSheet.jsx";
import { IconList, IconRoute, IconUndo, IconUsers, IconX } from "./components/Icons.jsx";

export default function App() {
  const [localState, setLocalState] = useState(() => loadLocalState());
  const [cloudState, setCloudState] = useState(null);
  const [session, setSession] = useState(null);
  const [households, setHouseholds] = useState([]);
  const [activeHouseholdId, setActiveHouseholdId] = useState(null);
  const [activeCloudListId, setActiveCloudListId] = useState(null);
  const [activeCloudStoreId, setActiveCloudStoreId] = useState(null);
  const [members, setMembers] = useState([]);

  const [tab, setTab] = useState("list"); // list | path | family
  const [scannerOpen, setScannerOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [staplesOpen, setStaplesOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null); // { item, aisleId, spot }
  const [searchQuery, setSearchQuery] = useState("");
  const [collapsedAisles, setCollapsedAisles] = useState(() => new Set());
  const [newStoreModalOpen, setNewStoreModalOpen] = useState(false);
  const [pendingJoinCode, setPendingJoinCode] = useState("");
  const [toastState, setToastState] = useState(null); // { message, undoLabel?, onUndo? }
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryPassword, setRecoveryPassword] = useState("");
  const [recoveryConfirm, setRecoveryConfirm] = useState("");
  const [recoveryError, setRecoveryError] = useState("");

  const toastTimerRef = useRef(null);
  const wakeLockRef = useRef(null);
  const wantWakeLockRef = useRef(false);
  const addInputRef = useRef(null);
  const searchInputRef = useRef(null);

  const showToast = useCallback((msg, opts = {}) => {
    const duration = opts.onUndo ? (opts.durationMs || 6000) : (opts.durationMs || 2400);
    setToastState({
      message: msg,
      undoLabel: opts.undoLabel || (opts.onUndo ? "Undo" : null),
      onUndo: opts.onUndo || null,
    });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastState(null), duration);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastState(null);
  }, []);

  // Screen Wake Lock API for hands-free shopping mode
  const releaseWakeLock = useCallback(async () => {
    wantWakeLockRef.current = false;
    setWakeLockActive(false);
    try {
      await wakeLockRef.current?.release?.();
    } catch {
      // Ignore
    }
    wakeLockRef.current = null;
  }, []);

  const requestWakeLock = useCallback(async ({ silent = false } = {}) => {
    if (typeof navigator === "undefined" || !("wakeLock" in navigator)) {
      if (!silent) showToast("Stay Awake isn’t supported in this browser.");
      return false;
    }
    try {
      const sentinel = await navigator.wakeLock.request("screen");
      wakeLockRef.current = sentinel;
      wantWakeLockRef.current = true;
      setWakeLockActive(true);
      sentinel.addEventListener("release", () => {
        if (wakeLockRef.current === sentinel) {
          wakeLockRef.current = null;
          setWakeLockActive(false);
        }
      });
      return true;
    } catch {
      if (!silent) showToast("Couldn’t keep screen awake — check battery saver.");
      return false;
    }
  }, [showToast]);

  const handleToggleWakeLock = useCallback(async () => {
    if (wakeLockActive) {
      await releaseWakeLock();
      showToast("Screen sleep restored");
    } else {
      const ok = await requestWakeLock();
      if (ok) showToast("Screen will stay awake while shopping");
    }
  }, [wakeLockActive, releaseWakeLock, requestWakeLock, showToast]);

  useEffect(() => {
    function onVisibility() {
      if (document.visibilityState === "visible" && wantWakeLockRef.current && !wakeLockRef.current) {
        requestWakeLock({ silent: true });
      }
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      wakeLockRef.current?.release?.().catch?.(() => {});
    };
  }, [requestWakeLock]);

  // Desktop keyboard shortcuts: '/' focuses search, 'n' focuses Add Item, 'Escape' closes sheets
  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === "Escape") {
        if (editingItem) setEditingItem(null);
        else if (staplesOpen) setStaplesOpen(false);
        else if (bulkOpen) setBulkOpen(false);
        else if (scannerOpen) setScannerOpen(false);
        else if (shareOpen) setShareOpen(false);
        else if (searchQuery) setSearchQuery("");
        else if (document.activeElement && typeof document.activeElement.blur === "function") {
          document.activeElement.blur();
        }
        return;
      }
      const tag = (e.target?.tagName || "").toLowerCase();
      const isTyping = tag === "input" || tag === "textarea" || tag === "select" || e.target?.isContentEditable;
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;
      if (tab !== "list" || editingItem || staplesOpen || bulkOpen || scannerOpen || shareOpen) return;

      if (e.key === "/") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        addInputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [tab, editingItem, staplesOpen, bulkOpen, scannerOpen, shareOpen, searchQuery]);

  // Persist local mode whenever it changes
  useEffect(() => {
    saveLocalState(localState);
  }, [localState]);

  // Capture ?join=CODE invite link on startup
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const join = params.get("join");
      if (join && /^[A-Za-z0-9]{6}$/.test(join.trim())) {
        setPendingJoinCode(join.trim().toUpperCase());
        setTab("family");
      }
    } catch {
      // Ignore
    }
  }, []);

  // Load Supabase auth session
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session || null);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession || null);
      if (event === "PASSWORD_RECOVERY") {
        setRecoveryOpen(true);
      }
      if (!nextSession) {
        setHouseholds([]);
        setActiveHouseholdId(null);
        setCloudState(null);
        setMembers([]);
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  const refreshHouseholdList = useCallback(async (preferredId = null) => {
    if (!session) return;
    try {
      const list = await fetchMyHouseholds();
      setHouseholds(list);
      if (preferredId && list.some((h) => h.id === preferredId)) {
        setActiveHouseholdId(preferredId);
      } else if (list.length > 0) {
        setActiveHouseholdId((prev) => (prev && list.some((h) => h.id === prev) ? prev : list[0].id));
      } else {
        setActiveHouseholdId(null);
        setCloudState(null);
      }
    } catch (err) {
      showToast(err?.message || "Could not load households");
    }
  }, [session, showToast]);

  useEffect(() => {
    if (session) refreshHouseholdList();
  }, [session, refreshHouseholdList]);

  const reloadCloudData = useCallback(async (hid) => {
    if (!hid) return;
    try {
      const data = await loadHouseholdData(hid);
      setCloudState(data);
      setMembers(data.members || []);
      setActiveCloudListId((prev) =>
        prev && data.lists.some((l) => l.id === prev) ? prev : data.lists[0]?.id || null
      );
      setActiveCloudStoreId((prev) =>
        prev && data.stores.some((s) => s.id === prev)
          ? prev
          : data.stores.find((s) => s.is_default)?.id || data.stores[0]?.id || null
      );
    } catch (err) {
      showToast(err?.message || "Sync error");
    }
  }, [showToast]);

  useEffect(() => {
    if (!activeHouseholdId || !session) return;
    reloadCloudData(activeHouseholdId);
    const unsub = subscribeHouseholdRealtime(activeHouseholdId, () => {
      reloadCloudData(activeHouseholdId);
    });
    return unsub;
  }, [activeHouseholdId, session, reloadCloudData]);

  // Derived active workspace (Cloud if signed in + household active, else Local)
  const isCloud = Boolean(session && activeHouseholdId && cloudState);
  const activeHousehold = useMemo(
    () => households.find((h) => h.id === activeHouseholdId) || null,
    [households, activeHouseholdId]
  );

  const data = isCloud ? cloudState : localState;
  const activeListId = isCloud ? activeCloudListId : localState.activeListId;
  const activeStoreId = isCloud ? activeCloudStoreId : localState.activeStoreId;

  const activeList = useMemo(
    () => data.lists.find((l) => l.id === activeListId) || data.lists[0] || null,
    [data.lists, activeListId]
  );
  const activeStore = useMemo(
    () => data.stores.find((s) => s.id === activeStoreId) || data.stores[0] || null,
    [data.stores, activeStoreId]
  );
  const storeAisles = useMemo(
    () => sortAisles(data.aisles.filter((a) => a.store_id === activeStore?.id)),
    [data.aisles, activeStore?.id]
  );
  const listItems = useMemo(
    () => data.items.filter((i) => i.list_id === activeList?.id),
    [data.items, activeList?.id]
  );

  const remainingCount = listItems.filter((i) => !i.checked).length;
  const checkedCount = listItems.filter((i) => i.checked).length;
  const staplesCount = useMemo(
    () =>
      buildStaplesCatalog({
        items: data.items,
        activeListItems: listItems,
        customStaples: localState.staples || [],
        overrides: data.overrides,
        storeAisles,
        storeId: activeStore?.id,
      }).length,
    [data.items, listItems, localState.staples, data.overrides, storeAisles, activeStore?.id]
  );

  function setActiveList(id) {
    setSearchQuery("");
    if (isCloud) setActiveCloudListId(id);
    else setLocalState((s) => ({ ...s, activeListId: id }));
  }

  function setActiveStore(id) {
    if (isCloud) setActiveCloudStoreId(id);
    else setLocalState((s) => ({ ...s, activeStoreId: id }));
  }

  // --- Mutations (work seamlessly in both Local and Cloud modes) ---

  async function handleAddItem({
    name,
    quantity = "",
    note = "",
    category_key,
    barcode = null,
    aisleId = null,
    spot = "",
    price = null,
    is_staple = false,
    image_url = null,
    rememberArea = false,
    silent = false,
  }) {
    if (!activeList) return null;
    const cat = category_key || categorizeItem(name);
    const trimmedSpot = String(spot || "").trim();
    const parsedPrice = parsePriceInput(price);
    const chosenAisle = aisleId ? storeAisles.find((a) => a.id === aisleId) : null;
    const aisle =
      chosenAisle || resolveAisleForItem({ name, category_key: cat }, storeAisles, data.overrides, activeStore?.id);
    const targetAisleId = chosenAisle?.id || aisle?.id || null;

    if (isCloud) {
      const tempId = uid();
      const optimistic = {
        id: tempId,
        list_id: activeList.id,
        household_id: activeHouseholdId,
        name,
        quantity,
        note,
        spot: trimmedSpot || null,
        price: parsedPrice,
        is_staple: Boolean(is_staple),
        image_url: image_url || null,
        category_key: cat,
        barcode,
        checked: false,
        checked_at: null,
        added_by: session.user.id,
        created_at: new Date().toISOString(),
      };
      setCloudState((prev) => (prev ? { ...prev, items: [...prev.items, optimistic] } : prev));
      const { data: inserted, error } = await supabase
        .from("list_items")
        .insert({
          list_id: activeList.id,
          household_id: activeHouseholdId,
          name,
          quantity,
          note,
          spot: trimmedSpot || null,
          price: parsedPrice,
          is_staple: Boolean(is_staple),
          image_url: image_url || null,
          category_key: cat,
          barcode,
          checked: false,
          added_by: session.user.id,
        })
        .select()
        .single();
      if (error) {
        showToast(error.message);
        reloadCloudData(activeHouseholdId);
        return null;
      }
      setCloudState((prev) =>
        prev ? { ...prev, items: prev.items.map((it) => (it.id === tempId ? inserted : it)) } : prev
      );

      if ((rememberArea || parsedPrice !== null) && targetAisleId && activeStore) {
        try {
          const saved = await upsertItemStoreOverride({
            householdId: activeHouseholdId,
            storeId: activeStore.id,
            itemName: name,
            aisleId: targetAisleId,
            spot: trimmedSpot || null,
            price: parsedPrice !== null ? parsedPrice : undefined,
          });
          setCloudState((prev) => {
            if (!prev) return prev;
            const others = prev.overrides.filter(
              (o) => !(o.store_id === saved.store_id && o.item_key === saved.item_key)
            );
            return { ...prev, overrides: [...others, saved] };
          });
        } catch {
          // Non-fatal
        }
      }
      if (!silent) {
        showToast(aisle ? `Added to ${aisle.name}${trimmedSpot ? ` · ${trimmedSpot}` : ""}` : `Added ${name}`);
      }
      return inserted;
    }

    const item = {
      id: uid(),
      list_id: activeList.id,
      name,
      quantity,
      note,
      spot: trimmedSpot,
      price: parsedPrice,
      is_staple: Boolean(is_staple),
      image_url: image_url || null,
      category_key: cat,
      barcode,
      checked: false,
      checked_at: null,
      created_at: new Date().toISOString(),
    };
    setLocalState((prev) => {
      let overrides = prev.overrides;
      if ((rememberArea || parsedPrice !== null) && targetAisleId && activeStore) {
        const key = normalizeItemKey(name);
        const existingOverride = overrides.find(
          (o) => o.store_id === activeStore.id && normalizeItemKey(o.item_key) === key
        );
        overrides = [
          ...overrides.filter(
            (o) => !(o.store_id === activeStore.id && normalizeItemKey(o.item_key) === key)
          ),
          {
            id: existingOverride?.id || uid(),
            store_id: activeStore.id,
            item_key: key,
            aisle_id: targetAisleId,
            spot: trimmedSpot || existingOverride?.spot || null,
            price: parsedPrice !== null ? parsedPrice : (existingOverride?.price ?? null),
            updated_at: new Date().toISOString(),
          },
        ];
      }
      return { ...prev, items: [...prev.items, item], overrides };
    });

    if (!silent) {
      showToast(aisle ? `Added to ${aisle.name}${trimmedSpot ? ` · ${trimmedSpot}` : ""}` : `Added ${name}`);
    }
    return item;
  }

  async function restoreItems(itemsToRestore) {
    if (!itemsToRestore || itemsToRestore.length === 0) return;
    if (isCloud) {
      setCloudState((prev) =>
        prev ? { ...prev, items: mergeRestoredItems(prev.items, itemsToRestore) } : prev
      );
      const rows = itemsToRestore.map((it) => ({
        id: it.id,
        list_id: it.list_id,
        household_id: it.household_id || activeHouseholdId,
        name: it.name,
        quantity: it.quantity || "",
        note: it.note || "",
        spot: it.spot || null,
        price: it.price ?? null,
        is_staple: Boolean(it.is_staple),
        image_url: it.image_url || null,
        category_key: it.category_key || "other",
        barcode: it.barcode || null,
        checked: Boolean(it.checked),
        checked_at: it.checked_at || null,
        added_by: it.added_by || session?.user?.id || null,
        created_at: it.created_at || new Date().toISOString(),
      }));
      const { error } = await supabase.from("list_items").upsert(rows, { onConflict: "id" });
      if (error) {
        showToast(error.message);
        reloadCloudData(activeHouseholdId);
      }
    } else {
      setLocalState((prev) => ({
        ...prev,
        items: mergeRestoredItems(prev.items, itemsToRestore),
      }));
    }
  }

  async function removeItemsByIds(ids) {
    const idSet = new Set(ids);
    if (idSet.size === 0) return;
    if (isCloud) {
      setCloudState((prev) =>
        prev ? { ...prev, items: prev.items.filter((it) => !idSet.has(it.id)) } : prev
      );
      const { error } = await supabase.from("list_items").delete().in("id", ids);
      if (error) reloadCloudData(activeHouseholdId);
    } else {
      setLocalState((prev) => ({
        ...prev,
        items: prev.items.filter((it) => !idSet.has(it.id)),
      }));
    }
  }

  async function handleBulkAddItems(entries, { sourceLabel = "Added" } = {}) {
    if (!entries || entries.length === 0) return;
    const added = [];
    for (const entry of entries) {
      const created = await handleAddItem({ ...entry, silent: true });
      if (created?.id) added.push(created);
    }
    if (added.length > 0) {
      const addedIds = added.map((it) => it.id);
      showToast(`${sourceLabel} ${added.length} ${added.length === 1 ? "item" : "items"}`, {
        onUndo: () => removeItemsByIds(addedIds),
      });
    }
  }

  async function handleVoiceAdd(transcript) {
    const parsed = parseBulkInput(transcript, { voice: true });
    if (parsed.length === 0) {
      showToast("Didn’t recognize any grocery items — try again.");
      return;
    }
    await handleBulkAddItems(parsed, { sourceLabel: "Heard & added" });
  }

  async function handleToggleStapleOnList(entry) {
    if (entry.onList && entry.listItemId) {
      await handleDeleteItem(entry.listItemId);
      return;
    }
    await handleAddItem({
      name: entry.name,
      quantity: entry.quantity || "",
      category_key: entry.category_key,
      aisleId: entry.aisle?.id || null,
      spot: entry.spot || "",
      price: entry.price ?? null,
      is_staple: Boolean(entry.isUserStarred),
      image_url: entry.image_url || null,
      rememberArea: false,
      silent: false,
    });
  }

  async function handleToggleItem(item) {
    const nextChecked = !item.checked;
    const nextCheckedAt = nextChecked ? new Date().toISOString() : null;
    if (isCloud) {
      setCloudState((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((it) =>
                it.id === item.id ? { ...it, checked: nextChecked, checked_at: nextCheckedAt } : it
              ),
            }
          : prev
      );
      const { error } = await supabase
        .from("list_items")
        .update({ checked: nextChecked, checked_at: nextCheckedAt })
        .eq("id", item.id);
      if (error) {
        showToast(error.message);
        reloadCloudData(activeHouseholdId);
      }
    } else {
      setLocalState((prev) => ({
        ...prev,
        items: prev.items.map((it) =>
          it.id === item.id ? { ...it, checked: nextChecked, checked_at: nextCheckedAt } : it
        ),
      }));
    }
  }

  async function handleSaveItemEdit({
    id,
    name,
    quantity,
    note,
    spot = "",
    price = null,
    is_staple = false,
    image_url = null,
    aisleId,
    rememberForStore,
  }) {
    const trimmedSpot = String(spot || "").trim();
    const parsedPrice = parsePriceInput(price);
    const stapleBool = Boolean(is_staple);
    const key = normalizeItemKey(name);

    // Sync local custom staples memory so starred items survive list clears
    setLocalState((prev) => {
      const rest = (prev.staples || []).filter((s) => normalizeItemKey(s.name) !== key);
      const nextStaples = stapleBool
        ? [{ name, quantity, category_key: categorizeItem(name), image_url, spot: trimmedSpot, price: parsedPrice }, ...rest]
        : rest;
      return { ...prev, staples: nextStaples };
    });

    if (isCloud) {
      setCloudState((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((it) =>
                it.id === id
                  ? { ...it, name, quantity, note, spot: trimmedSpot || null, price: parsedPrice, is_staple: stapleBool, image_url }
                  : it
              ),
            }
          : prev
      );
      const { error } = await supabase
        .from("list_items")
        .update({ name, quantity, note, spot: trimmedSpot || null, price: parsedPrice, is_staple: stapleBool, image_url })
        .eq("id", id);
      if (error) showToast(error.message);

      if (aisleId && rememberForStore && activeStore) {
        try {
          const saved = await upsertItemStoreOverride({
            householdId: activeHouseholdId,
            storeId: activeStore.id,
            itemName: name,
            aisleId,
            spot: trimmedSpot || null,
            price: parsedPrice,
          });
          setCloudState((prev) => {
            if (!prev) return prev;
            const others = prev.overrides.filter(
              (o) => !(o.store_id === saved.store_id && o.item_key === saved.item_key)
            );
            return { ...prev, overrides: [...others, saved] };
          });
          showToast(`Saved for ${activeStore.name}`);
        } catch (err) {
          showToast(err?.message || "Could not save store preference");
        }
      }
    } else {
      setLocalState((prev) => {
        let overrides = prev.overrides;
        if (aisleId && rememberForStore && activeStore) {
          overrides = [
            ...overrides.filter((o) => !(o.store_id === activeStore.id && normalizeItemKey(o.item_key) === key)),
            {
              id: uid(),
              store_id: activeStore.id,
              item_key: key,
              aisle_id: aisleId,
              spot: trimmedSpot || null,
              price: parsedPrice,
              updated_at: new Date().toISOString(),
            },
          ];
        }
        return {
          ...prev,
          items: prev.items.map((it) =>
            it.id === id
              ? { ...it, name, quantity, note, spot: trimmedSpot, price: parsedPrice, is_staple: stapleBool, image_url }
              : it
          ),
          overrides,
        };
      });
      if (aisleId && rememberForStore && activeStore) {
        showToast(`Saved for ${activeStore.name}`);
      }
    }
  }

  async function handleUpdateItemPhoto(item, nextImageUrl) {
    if (!item) return;
    if (isCloud) {
      setCloudState((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((it) =>
                it.id === item.id ? { ...it, image_url: nextImageUrl || null } : it
              ),
            }
          : prev
      );
      const { error } = await supabase
        .from("list_items")
        .update({ image_url: nextImageUrl || null })
        .eq("id", item.id);
      if (error) {
        showToast(error.message);
        reloadCloudData(activeHouseholdId);
        return;
      }
    } else {
      setLocalState((prev) => ({
        ...prev,
        items: prev.items.map((it) =>
          it.id === item.id ? { ...it, image_url: nextImageUrl || null } : it
        ),
      }));
    }
    showToast(nextImageUrl ? `Saved photo for ${item.name}` : `Removed photo for ${item.name}`);
  }

  async function handleDeleteItem(itemId) {
    const target = data.items.find((it) => it.id === itemId);
    const snapshot = target ? createUndoSnapshot([target], `Removed ${target.name}`) : null;
    await removeItemsByIds([itemId]);
    if (snapshot) {
      showToast(snapshot.label, {
        onUndo: () => restoreItems(snapshot.items),
      });
    }
  }

  const handleToggleAisleCollapsed = useCallback((aisleId) => {
    setCollapsedAisles((prev) => toggleCollapsedSet(prev, aisleId));
  }, []);

  const handleExpandAisle = useCallback((aisleId) => {
    setCollapsedAisles((prev) => expandAisleInSet(prev, aisleId));
  }, []);

  async function restoreStoreOverride(storeId, itemKey, itemName, previousOverride) {
    if (!storeId || !itemKey) return;
    if (isCloud) {
      if (previousOverride) {
        setCloudState((prev) => {
          if (!prev) return prev;
          const others = prev.overrides.filter(
            (o) => !(o.store_id === storeId && normalizeItemKey(o.item_key) === itemKey)
          );
          return { ...prev, overrides: [...others, previousOverride] };
        });
        try {
          await upsertItemStoreOverride({
            householdId: activeHouseholdId,
            storeId,
            itemName,
            aisleId: previousOverride.aisle_id,
            spot: previousOverride.spot ?? null,
            price: previousOverride.price ?? null,
          });
        } catch (err) {
          showToast(err?.message || "Could not undo move");
          reloadCloudData(activeHouseholdId);
        }
      } else {
        setCloudState((prev) =>
          prev
            ? {
                ...prev,
                overrides: prev.overrides.filter(
                  (o) => !(o.store_id === storeId && normalizeItemKey(o.item_key) === itemKey)
                ),
              }
            : prev
        );
        const { error } = await supabase
          .from("item_store_aisles")
          .delete()
          .eq("household_id", activeHouseholdId)
          .eq("store_id", storeId)
          .eq("item_key", itemKey);
        if (error) {
          showToast(error.message || "Could not undo move");
          reloadCloudData(activeHouseholdId);
        }
      }
    } else {
      setLocalState((prev) => {
        const others = prev.overrides.filter(
          (o) => !(o.store_id === storeId && normalizeItemKey(o.item_key) === itemKey)
        );
        return {
          ...prev,
          overrides: previousOverride ? [...others, previousOverride] : others,
        };
      });
    }
  }

  async function handleMoveItemToAisle(item, fromAisleId, targetAisleId) {
    if (!item || !activeStore || !targetAisleId || targetAisleId === fromAisleId || targetAisleId === "__other__") {
      return;
    }
    const targetAisle = storeAisles.find((a) => a.id === targetAisleId);
    if (!targetAisle) return;

    const storeId = activeStore.id;
    const itemKey = normalizeItemKey(item.name);
    const previousOverride =
      data.overrides.find(
        (o) => o.store_id === storeId && normalizeItemKey(o.item_key) === itemKey
      ) || null;
    const preservedSpot = previousOverride?.spot ?? item.spot ?? null;
    const preservedPrice = previousOverride?.price ?? item.price ?? null;

    if (isCloud) {
      const optimisticOverride = {
        id: previousOverride?.id || uid(),
        household_id: activeHouseholdId,
        store_id: storeId,
        item_key: itemKey,
        aisle_id: targetAisleId,
        spot: preservedSpot,
        price: preservedPrice,
        updated_at: new Date().toISOString(),
      };
      setCloudState((prev) => {
        if (!prev) return prev;
        const others = prev.overrides.filter(
          (o) => !(o.store_id === storeId && normalizeItemKey(o.item_key) === itemKey)
        );
        return { ...prev, overrides: [...others, optimisticOverride] };
      });
      try {
        const saved = await upsertItemStoreOverride({
          householdId: activeHouseholdId,
          storeId,
          itemName: item.name,
          aisleId: targetAisleId,
          spot: preservedSpot,
          price: preservedPrice,
        });
        setCloudState((prev) => {
          if (!prev) return prev;
          const others = prev.overrides.filter(
            (o) => !(o.store_id === saved.store_id && normalizeItemKey(o.item_key) === normalizeItemKey(saved.item_key))
          );
          return { ...prev, overrides: [...others, saved] };
        });
      } catch (err) {
        showToast(err?.message || "Could not move item");
        reloadCloudData(activeHouseholdId);
        return;
      }
    } else {
      setLocalState((prev) => {
        const others = prev.overrides.filter(
          (o) => !(o.store_id === storeId && normalizeItemKey(o.item_key) === itemKey)
        );
        return {
          ...prev,
          overrides: [
            ...others,
            {
              id: previousOverride?.id || uid(),
              store_id: storeId,
              item_key: itemKey,
              aisle_id: targetAisleId,
              spot: preservedSpot,
              price: preservedPrice,
              updated_at: new Date().toISOString(),
            },
          ],
        };
      });
    }

    handleExpandAisle(targetAisleId);
    showToast(`Moved "${item.name}" to ${targetAisle.name}`, {
      onUndo: () => restoreStoreOverride(storeId, itemKey, item.name, previousOverride),
    });
  }

  async function handleClearChecked() {
    if (!activeList) return;
    const checkedItems = listItems.filter((i) => i.checked);
    if (checkedItems.length === 0) return;
    const snapshot = createUndoSnapshot(
      checkedItems,
      `Cleared ${checkedItems.length} ${checkedItems.length === 1 ? "item" : "items"}`
    );
    await removeItemsByIds(checkedItems.map((i) => i.id));
    showToast(snapshot.label, {
      onUndo: () => restoreItems(snapshot.items),
    });
  }

  async function handleFinishTrip() {
    await handleClearChecked();
    if (wakeLockActive) {
      await releaseWakeLock();
    }
  }

  async function handleUncheckAll() {
    if (!activeList) return;
    const ids = listItems.filter((i) => i.checked).map((i) => i.id);
    if (ids.length === 0) return;
    if (isCloud) {
      setCloudState((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((it) =>
                it.list_id === activeList.id ? { ...it, checked: false, checked_at: null } : it
              ),
            }
          : prev
      );
      const { error } = await supabase
        .from("list_items")
        .update({ checked: false, checked_at: null })
        .in("id", ids);
      if (error) reloadCloudData(activeHouseholdId);
    } else {
      setLocalState((prev) => ({
        ...prev,
        items: prev.items.map((it) =>
          it.list_id === activeList.id ? { ...it, checked: false, checked_at: null } : it
        ),
      }));
    }
    showToast("All items moved back to list");
  }

  async function handleCreateList(name) {
    if (isCloud) {
      const { data: created, error } = await supabase
        .from("grocery_lists")
        .insert({
          household_id: activeHouseholdId,
          name,
          default_store_id: activeStore?.id || null,
        })
        .select()
        .single();
      if (error) {
        showToast(error.message);
        return;
      }
      setCloudState((prev) => (prev ? { ...prev, lists: [...prev.lists, created] } : prev));
      setActiveCloudListId(created.id);
    } else {
      const created = {
        id: uid(),
        name,
        default_store_id: activeStore?.id || null,
        created_at: new Date().toISOString(),
      };
      setLocalState((prev) => ({ ...prev, lists: [...prev.lists, created], activeListId: created.id }));
    }
    showToast(`Created “${name}”`);
  }

  async function handleDeleteList(listId) {
    if (data.lists.length <= 1) return;
    if (isCloud) {
      const { error } = await supabase.from("grocery_lists").delete().eq("id", listId);
      if (error) {
        showToast(error.message);
        return;
      }
      await reloadCloudData(activeHouseholdId);
    } else {
      setLocalState((prev) => {
        const remaining = prev.lists.filter((l) => l.id !== listId);
        return {
          ...prev,
          lists: remaining,
          items: prev.items.filter((it) => it.list_id !== listId),
          activeListId: prev.activeListId === listId ? remaining[0]?.id || null : prev.activeListId,
        };
      });
    }
    showToast("List deleted");
  }

  // --- Store & Aisle Path Mutations ---

  async function handleReorderAisles(storeId, newOrder) {
    if (isCloud) {
      setCloudState((prev) => {
        if (!prev) return prev;
        const others = prev.aisles.filter((a) => a.store_id !== storeId);
        return { ...prev, aisles: [...others, ...newOrder] };
      });
      // Persist updated positions
      await Promise.all(
        newOrder.map((a, idx) =>
          supabase.from("store_aisles").update({ position: idx }).eq("id", a.id)
        )
      );
    } else {
      setLocalState((prev) => {
        const others = prev.aisles.filter((a) => a.store_id !== storeId);
        return { ...prev, aisles: [...others, ...newOrder] };
      });
    }
  }

  async function handleAddAisle(storeId, name, color) {
    const position = storeAisles.length;
    if (isCloud) {
      const { data: created, error } = await supabase
        .from("store_aisles")
        .insert({
          store_id: storeId,
          household_id: activeHouseholdId,
          name,
          position,
          color,
          category_keys: [],
        })
        .select()
        .single();
      if (error) {
        showToast(error.message);
        return;
      }
      setCloudState((prev) => (prev ? { ...prev, aisles: [...prev.aisles, created] } : prev));
    } else {
      const created = { id: uid(), store_id: storeId, name, position, color, category_keys: [] };
      setLocalState((prev) => ({ ...prev, aisles: [...prev.aisles, created] }));
    }
    showToast(`Added aisle “${name}”`);
  }

  async function handleRenameAisle(aisleId, name) {
    if (isCloud) {
      setCloudState((prev) =>
        prev ? { ...prev, aisles: prev.aisles.map((a) => (a.id === aisleId ? { ...a, name } : a)) } : prev
      );
      await supabase.from("store_aisles").update({ name }).eq("id", aisleId);
    } else {
      setLocalState((prev) => ({
        ...prev,
        aisles: prev.aisles.map((a) => (a.id === aisleId ? { ...a, name } : a)),
      }));
    }
  }

  async function handleDeleteAisle(aisleId) {
    if (storeAisles.length <= 1) return;
    if (isCloud) {
      setCloudState((prev) => (prev ? { ...prev, aisles: prev.aisles.filter((a) => a.id !== aisleId) } : prev));
      await supabase.from("store_aisles").delete().eq("id", aisleId);
    } else {
      setLocalState((prev) => ({
        ...prev,
        aisles: prev.aisles.filter((a) => a.id !== aisleId),
        overrides: prev.overrides.filter((o) => o.aisle_id !== aisleId),
      }));
    }
  }

  async function handleCreateStore(name, templateKey) {
    const templateAisles =
      templateKey === "blank"
        ? [
            { name: "Produce", color: AISLE_COLORS[0], category_keys: ["produce"] },
            { name: "Main Aisles", color: AISLE_COLORS[2], category_keys: ["pantry", "snacks", "baking", "beverages"] },
            { name: "Checkout / Other", color: "#64748B", category_keys: ["other"] },
          ]
        : (STORE_TEMPLATES[templateKey]?.aisles || STORE_TEMPLATES.aldi.aisles);
    const icon = name.trim().charAt(0).toUpperCase() || "S";

    if (isCloud) {
      const { data: createdStore, error: sErr } = await supabase
        .from("stores")
        .insert({
          household_id: activeHouseholdId,
          name,
          icon,
          is_default: false,
        })
        .select()
        .single();
      if (sErr) {
        showToast(sErr.message);
        return;
      }
      const aisleRows = templateAisles.map((a, idx) => ({
        store_id: createdStore.id,
        household_id: activeHouseholdId,
        name: a.name,
        position: idx,
        color: a.color,
        category_keys: a.category_keys || [],
      }));
      const { data: createdAisles, error: aErr } = await supabase
        .from("store_aisles")
        .insert(aisleRows)
        .select();
      if (aErr) {
        showToast(aErr.message);
        return;
      }
      setCloudState((prev) =>
        prev
          ? {
              ...prev,
              stores: [...prev.stores, createdStore],
              aisles: [...prev.aisles, ...(createdAisles || [])],
            }
          : prev
      );
      setActiveCloudStoreId(createdStore.id);
    } else {
      const storeId = uid();
      const createdStore = { id: storeId, name, icon, is_default: false, created_at: new Date().toISOString() };
      const createdAisles = templateAisles.map((a, idx) => ({
        id: uid(),
        store_id: storeId,
        name: a.name,
        position: idx,
        color: a.color,
        category_keys: [...(a.category_keys || [])],
      }));
      setLocalState((prev) => ({
        ...prev,
        stores: [...prev.stores, createdStore],
        aisles: [...prev.aisles, ...createdAisles],
        activeStoreId: storeId,
      }));
    }
    showToast(`Created store “${name}”`);
  }

  async function handleDeleteStore(storeId) {
    if (data.stores.length <= 1) return;
    if (isCloud) {
      await supabase.from("stores").delete().eq("id", storeId);
      await reloadCloudData(activeHouseholdId);
    } else {
      setLocalState((prev) => {
        const remaining = prev.stores.filter((s) => s.id !== storeId);
        return {
          ...prev,
          stores: remaining,
          aisles: prev.aisles.filter((a) => a.store_id !== storeId),
          overrides: prev.overrides.filter((o) => o.store_id !== storeId),
          activeStoreId: prev.activeStoreId === storeId ? remaining[0]?.id || null : prev.activeStoreId,
        };
      });
    }
    showToast("Store deleted");
  }

  // --- Barcode Scan Add & Remember ---

  async function handleAddScannedProduct({
    barcode,
    product_name,
    brand,
    quantity,
    spot = "",
    image_url = null,
    aisleId,
    category_key,
    rememberBarcode,
  }) {
    const trimmedSpot = String(spot || "").trim();
    if (rememberBarcode && barcode) {
      if (isCloud) {
        try {
          const savedBarcode = await upsertCustomBarcode({
            householdId: activeHouseholdId,
            barcode,
            product_name,
            brand,
            default_quantity: quantity,
            category_key,
            image_url: image_url || null,
          });
          setCloudState((prev) => {
            if (!prev) return prev;
            const rest = prev.barcodes.filter((b) => b.barcode !== savedBarcode.barcode);
            return { ...prev, barcodes: [savedBarcode, ...rest] };
          });
        } catch {
          // Non-fatal
        }
      } else {
        setLocalState((prev) => {
          const rest = prev.barcodes.filter((b) => b.barcode !== barcode);
          return {
            ...prev,
            barcodes: [
              {
                id: uid(),
                barcode,
                product_name,
                brand,
                default_quantity: quantity,
                category_key,
                image_url: image_url || null,
                created_at: new Date().toISOString(),
              },
              ...rest,
            ],
          };
        });
      }
    }

    await handleAddItem({
      name: product_name,
      quantity,
      note: brand || "",
      spot: trimmedSpot,
      image_url: image_url || null,
      category_key,
      barcode,
      aisleId: aisleId || null,
      rememberArea: Boolean(aisleId),
    });
  }

  // --- Household RPC handlers ---

  async function handleCreateHousehold(name, displayName) {
    const res = await createHousehold(name, displayName);
    const createdId = res?.household?.id;
    await refreshHouseholdList(createdId);
    if (createdId) {
      setActiveHouseholdId(createdId);
      await reloadCloudData(createdId);
    }
    showToast("Household ready!");
  }

  async function handleJoinHousehold(code, displayName) {
    const res = await joinHousehold(code, displayName);
    const joinedId = res?.household?.id;
    await refreshHouseholdList(joinedId);
    if (joinedId) {
      setActiveHouseholdId(joinedId);
      await reloadCloudData(joinedId);
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete("join");
        window.history.replaceState({}, "", url.pathname + url.search + url.hash);
      } catch {
        // Ignore
      }
    }
    showToast("Joined household!");
  }

  async function handleMigrateLocal() {
    if (!isCloud || !activeList) return { migratedItems: 0, migratedBarcodes: 0 };
    const result = await migrateLocalItemsToHousehold({
      householdId: activeHouseholdId,
      userId: session.user.id,
      targetListId: activeList.id,
      localItems: localState.items,
      localBarcodes: localState.barcodes,
    });
    setLocalState((prev) => ({ ...prev, items: [], barcodes: [] }));
    await reloadCloudData(activeHouseholdId);
    showToast(`Imported ${result.migratedItems} item(s)!`);
    return result;
  }

  async function handleSignOut() {
    if (supabase) await supabase.auth.signOut();
    showToast("Signed out — back to local mode");
  }

  async function handlePasswordRecovery(e) {
    e.preventDefault();
    setRecoveryError("");
    if (recoveryPassword.length < 6) {
      setRecoveryError("Password must be at least 6 characters.");
      return;
    }
    if (recoveryPassword !== recoveryConfirm) {
      setRecoveryError("Passwords don't match.");
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: recoveryPassword });
    if (error) {
      setRecoveryError(error.message);
      return;
    }
    setRecoveryOpen(false);
    setRecoveryPassword("");
    setRecoveryConfirm("");
    showToast("Password updated!");
  }

  return (
    <div className="app-shell">
      <ListHeader
        lists={data.lists}
        activeList={activeList}
        remainingCount={remainingCount}
        checkedCount={checkedCount}
        isSynced={isCloud}
        householdName={activeHousehold?.name}
        onSelectList={setActiveList}
        onCreateList={handleCreateList}
        onDeleteList={handleDeleteList}
        onOpenShare={() => setShareOpen(true)}
      />

      <main className="app-main">
        {tab !== "family" && (
          <StoreSelector
            stores={data.stores}
            activeStoreId={activeStore?.id}
            onSelectStore={setActiveStore}
            onAddStore={() => {
              setTab("path");
              setNewStoreModalOpen(true);
            }}
          />
        )}

        {tab === "list" && (
          <>
            <AddItemBar
              store={activeStore}
              storeAisles={storeAisles}
              overrides={data.overrides}
              storeId={activeStore?.id}
              allItems={data.items}
              customBarcodes={data.barcodes}
              isCloud={isCloud}
              householdId={activeHouseholdId}
              supabaseClient={supabase}
              inputRef={addInputRef}
              staplesCount={staplesCount}
              onAddItem={handleAddItem}
              onVoiceAdd={handleVoiceAdd}
              onOpenScanner={() => setScannerOpen(true)}
              onOpenStaples={() => setStaplesOpen(true)}
              onOpenBulkImport={() => setBulkOpen(true)}
              onNotify={showToast}
            />
            <GroceryListView
              items={listItems}
              store={activeStore}
              storeAisles={storeAisles}
              overrides={data.overrides}
              searchQuery={searchQuery}
              searchInputRef={searchInputRef}
              wakeLockActive={wakeLockActive}
              onSearchQueryChange={setSearchQuery}
              onToggleWakeLock={handleToggleWakeLock}
              collapsedAisles={collapsedAisles}
              onToggleItem={handleToggleItem}
              onDeleteItem={handleDeleteItem}
              onMoveItemToAisle={handleMoveItemToAisle}
              onToggleAisleCollapsed={handleToggleAisleCollapsed}
              onExpandAisle={handleExpandAisle}
              isCloud={isCloud}
              householdId={activeHouseholdId}
              supabaseClient={supabase}
              onEditItem={(item, aisleId, spot) => setEditingItem({ item, aisleId, spot })}
              onUpdateItemPhoto={handleUpdateItemPhoto}
              onQuickAdd={handleAddItem}
              onClearChecked={handleClearChecked}
              onFinishTrip={handleFinishTrip}
              onUncheckAll={handleUncheckAll}
              onNotify={showToast}
            />
          </>
        )}

        {tab === "path" && (
          <StorePathEditor
            stores={data.stores}
            activeStore={activeStore}
            storeAisles={storeAisles}
            onSelectStore={setActiveStore}
            onReorderAisles={handleReorderAisles}
            onAddAisle={handleAddAisle}
            onRenameAisle={handleRenameAisle}
            onDeleteAisle={handleDeleteAisle}
            onCreateStore={handleCreateStore}
            onDeleteStore={handleDeleteStore}
            newStoreModalOpen={newStoreModalOpen}
            setNewStoreModalOpen={setNewStoreModalOpen}
          />
        )}

        {tab === "family" && (
          <FamilySyncPanel
            session={session}
            households={households}
            activeHousehold={activeHousehold}
            members={members}
            pendingJoinCode={pendingJoinCode}
            localItemsCount={isCloud ? localState.items.length : 0}
            onClearPendingJoinCode={() => setPendingJoinCode("")}
            onSwitchHousehold={(hid) => setActiveHouseholdId(hid)}
            onCreateHousehold={handleCreateHousehold}
            onJoinHousehold={handleJoinHousehold}
            onMigrateLocal={handleMigrateLocal}
            onSignOut={handleSignOut}
          />
        )}
      </main>

      <nav className="bottom-nav" aria-label="Primary">
        <button
          type="button"
          className={`nav-tab ${tab === "list" ? "active" : ""}`}
          onClick={() => setTab("list")}
        >
          <IconList size={21} />
          <span>List</span>
        </button>
        <button
          type="button"
          className={`nav-tab ${tab === "path" ? "active" : ""}`}
          onClick={() => setTab("path")}
        >
          <IconRoute size={21} />
          <span>Store Path</span>
        </button>
        <button
          type="button"
          className={`nav-tab ${tab === "family" ? "active" : ""}`}
          onClick={() => setTab("family")}
        >
          <span className="nav-icon-wrap">
            <IconUsers size={21} />
            {isCloud && <span className="nav-live-dot" aria-hidden="true" />}
          </span>
          <span>Family</span>
        </button>
      </nav>

      {editingItem && (
        <ItemEditorSheet
          item={editingItem.item}
          currentAisleId={editingItem.aisleId}
          currentSpot={editingItem.spot || ""}
          store={activeStore}
          storeAisles={storeAisles}
          isCloud={isCloud}
          householdId={activeHouseholdId}
          supabaseClient={supabase}
          onSave={handleSaveItemEdit}
          onDelete={handleDeleteItem}
          onClose={() => setEditingItem(null)}
        />
      )}

      {scannerOpen && (
        <BarcodeScannerSheet
          store={activeStore}
          storeAisles={storeAisles}
          overrides={data.overrides}
          customBarcodes={data.barcodes}
          isCloud={isCloud}
          householdId={activeHouseholdId}
          supabaseClient={supabase}
          onAddScannedProduct={handleAddScannedProduct}
          onClose={() => setScannerOpen(false)}
        />
      )}

      {staplesOpen && (
        <StaplesSheet
          items={data.items}
          activeListItems={listItems}
          customStaples={localState.staples || []}
          overrides={data.overrides}
          store={activeStore}
          storeAisles={storeAisles}
          onToggleStapleOnList={handleToggleStapleOnList}
          onClose={() => setStaplesOpen(false)}
        />
      )}

      {bulkOpen && (
        <BulkImportSheet
          store={activeStore}
          storeAisles={storeAisles}
          overrides={data.overrides}
          activeListItems={listItems}
          onImportItems={(items) => handleBulkAddItems(items, { sourceLabel: "Imported" })}
          onClose={() => setBulkOpen(false)}
        />
      )}

      {shareOpen && (
        <ErrorBoundary variant="sheet" onReset={() => setShareOpen(false)}>
        <ShareSheet
          activeList={activeList}
          activeStore={activeStore}
          items={listItems}
          storeAisles={storeAisles}
          overrides={data.overrides}
          household={activeHousehold}
          onOpenFamily={() => setTab("family")}
          onClose={() => setShareOpen(false)}
        />
        </ErrorBoundary>
      )}

      {recoveryOpen && (
        <div className="modal-backdrop">
          <div className="sheet" role="dialog" aria-label="Reset password">
            <div className="sheet-header">
              <h2>Set New Password</h2>
              <button type="button" className="sheet-close" onClick={() => setRecoveryOpen(false)} aria-label="Close">
                <IconX size={20} />
              </button>
            </div>
            <form className="sheet-form" onSubmit={handlePasswordRecovery}>
              <label className="field">
                <span>New password</span>
                <input
                  type="password"
                  className="text-input"
                  value={recoveryPassword}
                  onChange={(e) => setRecoveryPassword(e.target.value)}
                  minLength={6}
                  required
                />
              </label>
              <label className="field">
                <span>Confirm new password</span>
                <input
                  type="password"
                  className="text-input"
                  value={recoveryConfirm}
                  onChange={(e) => setRecoveryConfirm(e.target.value)}
                  minLength={6}
                  required
                />
              </label>
              {recoveryError && <div className="notice-box warn">{recoveryError}</div>}
              <button type="submit" className="btn btn-primary full-width">
                Update Password
              </button>
            </form>
          </div>
        </div>
      )}

      {toastState && (
        <div className={`toast ${toastState.onUndo ? "has-undo" : ""}`} role="status" aria-live="polite">
          <span className="toast-msg">{toastState.message}</span>
          {toastState.onUndo && (
            <button
              type="button"
              className="toast-undo-btn"
              onClick={() => {
                const fn = toastState.onUndo;
                dismissToast();
                fn();
              }}
              data-testid="toast-undo-btn"
            >
              <IconUndo size={14} />
              <span>{toastState.undoLabel || "Undo"}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
