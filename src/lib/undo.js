export function createUndoSnapshot(items, label) {
  const snapshot = (items || []).map((item) => ({ ...item }));
  return {
    label,
    items: snapshot,
    createdAt: Date.now(),
  };
}

export function mergeRestoredItems(currentItems, restoredItems) {
  const existingIds = new Set((currentItems || []).map((it) => it.id));
  const toAdd = (restoredItems || []).filter((it) => it && it.id && !existingIds.has(it.id));
  return [...(currentItems || []), ...toAdd].sort(
    (a, b) => new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime()
  );
}
