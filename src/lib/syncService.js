import { supabase } from "./supabaseClient.js";
import { normalizeItemKey } from "./categorizer.js";
import { migrateDataUrlIfNeeded } from "./imageUpload.js";

function assertClient() {
  if (!supabase) {
    throw new Error("Cloud sync is not configured in this build.");
  }
  return supabase;
}

export async function fetchMyHouseholds() {
  const sb = assertClient();
  const { data: memberships, error: memErr } = await sb
    .from("household_members")
    .select("household_id, display_name, role, joined_at");
  if (memErr) throw memErr;
  if (!memberships || memberships.length === 0) return [];

  const ids = memberships.map((m) => m.household_id);
  const { data: households, error: hErr } = await sb
    .from("households")
    .select("id, name, invite_code, created_by, created_at")
    .in("id", ids)
    .order("created_at", { ascending: true });
  if (hErr) throw hErr;

  return (households || []).map((h) => ({
    ...h,
    membership: memberships.find((m) => m.household_id === h.id) || null,
  }));
}

export async function createHousehold(name, displayName) {
  const sb = assertClient();
  const { data, error } = await sb.rpc("create_household_with_defaults", {
    p_name: name || "Our Household",
    p_display_name: displayName || "Shopper",
  });
  if (error) throw error;
  return data;
}

export async function joinHousehold(code, displayName) {
  const sb = assertClient();
  const { data, error } = await sb.rpc("join_household_by_code", {
    p_code: String(code || "").trim().toUpperCase(),
    p_display_name: displayName || "Shopper",
  });
  if (error) throw error;
  return data;
}

export async function loadHouseholdData(householdId) {
  const sb = assertClient();
  const [storesRes, aislesRes, listsRes, itemsRes, overridesRes, barcodesRes, membersRes] = await Promise.all([
    sb.from("stores").select("*").eq("household_id", householdId).order("created_at", { ascending: true }),
    sb.from("store_aisles").select("*").eq("household_id", householdId).order("position", { ascending: true }),
    sb.from("grocery_lists").select("*").eq("household_id", householdId).order("created_at", { ascending: true }),
    sb.from("list_items").select("*").eq("household_id", householdId).order("created_at", { ascending: true }),
    sb.from("item_store_aisles").select("*").eq("household_id", householdId),
    sb.from("custom_barcodes").select("*").eq("household_id", householdId).order("created_at", { ascending: false }),
    sb.from("household_members").select("user_id, display_name, role, joined_at").eq("household_id", householdId).order("joined_at", { ascending: true }),
  ]);

  for (const res of [storesRes, aislesRes, listsRes, itemsRes, overridesRes, barcodesRes, membersRes]) {
    if (res.error) throw res.error;
  }

  return {
    stores: storesRes.data || [],
    aisles: aislesRes.data || [],
    lists: listsRes.data || [],
    items: itemsRes.data || [],
    overrides: overridesRes.data || [],
    barcodes: barcodesRes.data || [],
    members: membersRes.data || [],
  };
}

export async function migrateLocalItemsToHousehold({ householdId, userId, targetListId, localItems, localBarcodes }) {
  const sb = assertClient();
  let migratedItems = 0;
  let migratedBarcodes = 0;

  if (targetListId && Array.isArray(localItems) && localItems.length > 0) {
    const rows = await Promise.all(
      localItems.map(async (item) => {
        const uploadedImageUrl = await migrateDataUrlIfNeeded({
          imageUrl: item.image_url,
          householdId,
          supabaseClient: sb,
        });
        return {
          list_id: targetListId,
          household_id: householdId,
          name: item.name,
          quantity: item.quantity || "",
          note: item.note || "",
          spot: item.spot ? String(item.spot).trim() : null,
          image_url: uploadedImageUrl,
          category_key: item.category_key || "other",
          barcode: item.barcode || null,
          checked: Boolean(item.checked),
          checked_at: item.checked ? item.checked_at || new Date().toISOString() : null,
          added_by: userId,
        };
      })
    );
    const { error } = await sb.from("list_items").insert(rows);
    if (error) throw error;
    migratedItems = rows.length;
  }

  if (Array.isArray(localBarcodes) && localBarcodes.length > 0) {
    const bRows = await Promise.all(
      localBarcodes.map(async (b) => {
        const uploadedImageUrl = await migrateDataUrlIfNeeded({
          imageUrl: b.image_url,
          householdId,
          supabaseClient: sb,
        });
        return {
          household_id: householdId,
          barcode: b.barcode,
          product_name: b.product_name,
          brand: b.brand || "",
          default_quantity: b.default_quantity || "",
          category_key: b.category_key || "other",
          image_url: uploadedImageUrl,
        };
      })
    );
    const { error } = await sb
      .from("custom_barcodes")
      .upsert(bRows, { onConflict: "household_id,barcode" });
    if (error) throw error;
    migratedBarcodes = bRows.length;
  }

  return { migratedItems, migratedBarcodes };
}

export function subscribeHouseholdRealtime(householdId, onChange) {
  if (!supabase || !householdId) return () => {};
  const tables = [
    "list_items",
    "grocery_lists",
    "stores",
    "store_aisles",
    "item_store_aisles",
    "custom_barcodes",
  ];

  const channel = supabase.channel(`household:${householdId}`);
  for (const table of tables) {
    channel.on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table,
        filter: `household_id=eq.${householdId}`,
      },
      (payload) => onChange(table, payload)
    );
  }

  channel.subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

export async function upsertItemStoreOverride({ householdId, storeId, itemName, aisleId, spot, price }) {
  const sb = assertClient();
  const itemKey = normalizeItemKey(itemName);
  const payload = {
    household_id: householdId,
    store_id: storeId,
    item_key: itemKey,
    aisle_id: aisleId,
    updated_at: new Date().toISOString(),
  };
  if (spot !== undefined) {
    const trimmed = String(spot || "").trim();
    payload.spot = trimmed || null;
  }
  if (price !== undefined) {
    payload.price = price === null || price === "" ? null : Number(price);
  }
  const { data, error } = await sb
    .from("item_store_aisles")
    .upsert(payload, { onConflict: "household_id,store_id,item_key" })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function upsertCustomBarcode({
  householdId,
  barcode,
  product_name,
  brand = "",
  default_quantity = "",
  category_key = "other",
  image_url = null,
}) {
  const sb = assertClient();
  const { data, error } = await sb
    .from("custom_barcodes")
    .upsert(
      {
        household_id: householdId,
        barcode,
        product_name,
        brand,
        default_quantity,
        category_key,
        image_url: image_url || null,
      },
      { onConflict: "household_id,barcode" }
    )
    .select()
    .single();
  if (error) throw error;
  return data;
}
