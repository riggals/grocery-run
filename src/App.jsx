import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { loadLocalState, saveLocalState, uid } from "./lib/localStore.js";
import { STORE_TEMPLATES, AISLE_COLORS } from "./lib/storeTemplates.js";
import { categorizeItem, normalizeItemKey } from "./lib/categorizer.js";
import { resolveAisleForItem, sortAisles } from "./lib/pathSort.js";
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
import { FamilySyncPanel } from "./components/FamilySyncSheet.jsx";
import { IconList, IconRoute, IconUsers, IconX } from "./components/Icons.jsx";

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
  const [editingItem, setEditingItem] = useState(null); // { item, aisleId, spot }
  const [searchQuery, setSearchQuery] = useState("");
  const [newStoreModalOpen, setNewStoreModalOpen] = useState(false);
  const [pendingJoinCode, setPendingJoinCode] = useState("");
  const [toast, setToast] = useState("");
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryPassword, setRecoveryPassword] = useState("");
  const [recoveryConfirm, setRecoveryConfirm] = useState("");
  const [recoveryError, setRecoveryError] = useState("");

  const toastTimerRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(""), 2400);
  }, []);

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
    image_url = null,
    rememberArea = false,
  }) {
    if (!activeList) return;
    const cat = category_key || categorizeItem(name);
    const trimmedSpot = String(spot || "").trim();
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
      } else {
        setCloudState((prev) =>
          prev ? { ...prev, items: prev.items.map((it) => (it.id === tempId ? inserted : it)) } : prev
        );
      }

      if (rememberArea && targetAisleId && activeStore) {
        try {
          const saved = await upsertItemStoreOverride({
            householdId: activeHouseholdId,
            storeId: activeStore.id,
            itemName: name,
            aisleId: targetAisleId,
            spot: trimmedSpot || null,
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
    } else {
      const item = {
        id: uid(),
        list_id: activeList.id,
        name,
        quantity,
        note,
        spot: trimmedSpot,
        image_url: image_url || null,
        category_key: cat,
        barcode,
        checked: false,
        checked_at: null,
        created_at: new Date().toISOString(),
      };
      setLocalState((prev) => {
        let overrides = prev.overrides;
        if (rememberArea && targetAisleId && activeStore) {
          const key = normalizeItemKey(name);
          overrides = [
            ...overrides.filter(
              (o) => !(o.store_id === activeStore.id && normalizeItemKey(o.item_key) === key)
            ),
            {
              id: uid(),
              store_id: activeStore.id,
              item_key: key,
              aisle_id: targetAisleId,
              spot: trimmedSpot || null,
              updated_at: new Date().toISOString(),
            },
          ];
        }
        return { ...prev, items: [...prev.items, item], overrides };
      });
    }

    showToast(aisle ? `Added to ${aisle.name}${trimmedSpot ? ` · ${trimmedSpot}` : ""}` : `Added ${name}`);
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
    image_url = null,
    aisleId,
    rememberForStore,
  }) {
    const trimmedSpot = String(spot || "").trim();
    if (isCloud) {
      setCloudState((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((it) =>
                it.id === id ? { ...it, name, quantity, note, spot: trimmedSpot || null, image_url } : it
              ),
            }
          : prev
      );
      const { error } = await supabase
        .from("list_items")
        .update({ name, quantity, note, spot: trimmedSpot || null, image_url })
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
          });
          setCloudState((prev) => {
            if (!prev) return prev;
            const others = prev.overrides.filter(
              (o) => !(o.store_id === saved.store_id && o.item_key === saved.item_key)
            );
            return { ...prev, overrides: [...others, saved] };
          });
          showToast(`Remembered area for ${activeStore.name}`);
        } catch (err) {
          showToast(err?.message || "Could not save area override");
        }
      }
    } else {
      setLocalState((prev) => {
        let overrides = prev.overrides;
        if (aisleId && rememberForStore && activeStore) {
          const key = normalizeItemKey(name);
          overrides = [
            ...overrides.filter((o) => !(o.store_id === activeStore.id && normalizeItemKey(o.item_key) === key)),
            {
              id: uid(),
              store_id: activeStore.id,
              item_key: key,
              aisle_id: aisleId,
              spot: trimmedSpot || null,
              updated_at: new Date().toISOString(),
            },
          ];
        }
        return {
          ...prev,
          items: prev.items.map((it) =>
            it.id === id ? { ...it, name, quantity, note, spot: trimmedSpot, image_url } : it
          ),
          overrides,
        };
      });
      if (aisleId && rememberForStore && activeStore) {
        showToast(`Remembered area for ${activeStore.name}`);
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
    if (isCloud) {
      setCloudState((prev) => (prev ? { ...prev, items: prev.items.filter((it) => it.id !== itemId) } : prev));
      const { error } = await supabase.from("list_items").delete().eq("id", itemId);
      if (error) {
        showToast(error.message);
        reloadCloudData(activeHouseholdId);
      }
    } else {
      setLocalState((prev) => ({ ...prev, items: prev.items.filter((it) => it.id !== itemId) }));
    }
  }

  async function handleClearChecked() {
    if (!activeList) return;
    const ids = listItems.filter((i) => i.checked).map((i) => i.id);
    if (ids.length === 0) return;
    if (isCloud) {
      setCloudState((prev) =>
        prev ? { ...prev, items: prev.items.filter((it) => !(it.list_id === activeList.id && it.checked)) } : prev
      );
      const { error } = await supabase.from("list_items").delete().in("id", ids);
      if (error) reloadCloudData(activeHouseholdId);
    } else {
      setLocalState((prev) => ({
        ...prev,
        items: prev.items.filter((it) => !(it.list_id === activeList.id && it.checked)),
      }));
    }
    showToast(`Cleared ${ids.length} item(s)`);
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
              onAddItem={handleAddItem}
              onOpenScanner={() => setScannerOpen(true)}
              onNotify={showToast}
            />
            <GroceryListView
              items={listItems}
              store={activeStore}
              storeAisles={storeAisles}
              overrides={data.overrides}
              searchQuery={searchQuery}
              onSearchQueryChange={setSearchQuery}
              onToggleItem={handleToggleItem}
              isCloud={isCloud}
              householdId={activeHouseholdId}
              supabaseClient={supabase}
              onEditItem={(item, aisleId, spot) => setEditingItem({ item, aisleId, spot })}
              onUpdateItemPhoto={handleUpdateItemPhoto}
              onQuickAdd={handleAddItem}
              onClearChecked={handleClearChecked}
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

      {shareOpen && (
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

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
