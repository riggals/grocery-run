import { sortAisles } from "./pathSort.js";

export const DRAG_START_THRESHOLD_PX = 4;
export const SWIPE_LOCK_PX = 14;
export const SWIPE_DIRECTION_RATIO = 1.6;
export const SWIPE_TRIGGER_PX = 72;
export const SWIPE_MAX_OFFSET_PX = 104;
export const AUTO_SCROLL_EDGE_PX = 90;
export const AUTO_SCROLL_MAX_SPEED = 14;

/**
 * Returns true once pointer movement passes the drag activation threshold.
 */
export function hasExceededDragThreshold(dx, dy, threshold = DRAG_START_THRESHOLD_PX) {
  return Math.hypot(dx, dy) >= threshold;
}

/**
 * Determines swipe axis lock so normal vertical scrolling is never hijacked.
 * Returns "horizontal", "vertical", or null (undecided).
 */
export function detectSwipeAxis(
  dx,
  dy,
  lockPx = SWIPE_LOCK_PX,
  ratio = SWIPE_DIRECTION_RATIO
) {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (absX < lockPx && absY < lockPx) return null;
  if (absX >= lockPx && absX > absY * ratio) return "horizontal";
  if (absY >= lockPx && absY >= absX) return "vertical";
  return null;
}

/**
 * Applies soft rubber-band resistance beyond the trigger threshold and clamps max travel.
 */
export function clampSwipeOffset(
  dx,
  triggerPx = SWIPE_TRIGGER_PX,
  maxOffset = SWIPE_MAX_OFFSET_PX
) {
  const sign = dx < 0 ? -1 : 1;
  const abs = Math.abs(dx);
  if (abs <= triggerPx) return dx;
  const extra = (abs - triggerPx) * 0.35;
  return sign * Math.min(maxOffset, triggerPx + extra);
}

/**
 * Maps final horizontal offset to a swipe action.
 * Right swipe -> "check" (In Cart / Put Back)
 * Left swipe  -> "remove" (Remove with Undo)
 */
export function resolveSwipeAction(dx, triggerPx = SWIPE_TRIGGER_PX) {
  if (dx >= triggerPx) return "check";
  if (dx <= -triggerPx) return "remove";
  return null;
}

/**
 * Computes vertical window scroll velocity (px/frame) when dragging near viewport edges.
 */
export function computeAutoScrollDelta(
  clientY,
  viewportHeight,
  topInset = 72,
  bottomInset = 92,
  edgePx = AUTO_SCROLL_EDGE_PX,
  maxSpeed = AUTO_SCROLL_MAX_SPEED
) {
  if (!Number.isFinite(clientY) || !Number.isFinite(viewportHeight) || edgePx <= 0) {
    return 0;
  }
  const topZone = topInset + edgePx;
  const bottomZone = viewportHeight - bottomInset - edgePx;

  if (clientY < topZone) {
    const ratio = Math.min(1, Math.max(0, (topZone - clientY) / edgePx));
    return -Math.round(ratio * maxSpeed * 10) / 10;
  }
  if (clientY > bottomZone) {
    const ratio = Math.min(1, Math.max(0, (clientY - bottomZone) / edgePx));
    return Math.round(ratio * maxSpeed * 10) / 10;
  }
  return 0;
}

/**
 * Finds the first drop aisle container or quick-drop pill under a pointer hit stack.
 */
export function resolveDropAisleFromElements(elements) {
  if (!Array.isArray(elements)) return null;
  for (const el of elements) {
    if (!el) continue;
    const aisleId = el.dataset?.dropAisleId ?? el.getAttribute?.("data-drop-aisle-id");
    if (aisleId) {
      const pillAttr = el.dataset?.dropPill ?? el.getAttribute?.("data-drop-pill");
      return {
        aisleId,
        isQuickPill: pillAttr === "true" || pillAttr === true,
      };
    }
  }
  return null;
}

/**
 * Returns true when an aisle is a valid move destination for an item.
 */
export function isValidDropTarget(targetAisleId, sourceAisleId) {
  return Boolean(
    targetAisleId &&
      targetAisleId !== sourceAisleId &&
      targetAisleId !== "__other__"
  );
}

/**
 * Builds the horizontal quick-drop aisle list (all store aisles except source),
 * preserving walking-path order and annotating current unchecked item counts.
 */
export function getQuickDropAisles(storeAisles, sourceAisleId, aisleItemCounts = new Map()) {
  const ordered = sortAisles(storeAisles);
  const countLookup =
    aisleItemCounts instanceof Map
      ? (id) => aisleItemCounts.get(id) || 0
      : (id) => Number(aisleItemCounts?.[id] || 0);

  return ordered
    .filter((a) => a.id !== sourceAisleId)
    .map((aisle, idx) => ({
      ...aisle,
      stepNumber: ordered.findIndex((o) => o.id === aisle.id) + 1 || idx + 1,
      itemCount: countLookup(aisle.id),
    }));
}

/**
 * Given vertical rects for ordered aisle rows and the pointer Y coordinate,
 * returns the insertion slot index (0..rects.length) where the row would be inserted.
 */
export function computeAisleInsertionIndex(rects, pointerY) {
  if (!Array.isArray(rects) || rects.length === 0) return 0;
  for (let i = 0; i < rects.length; i += 1) {
    const r = rects[i];
    const mid = r.top + r.height / 2;
    if (pointerY < mid) return i;
  }
  return rects.length;
}

/**
 * Converts an insertion slot (0..length) into the destination index for moveAisle(list, from, to).
 */
export function insertionToMoveIndex(fromIndex, insertionBeforeIndex, length) {
  if (!Number.isFinite(length) || length <= 0) return 0;
  if (
    !Number.isFinite(fromIndex) ||
    !Number.isFinite(insertionBeforeIndex) ||
    fromIndex < 0 ||
    fromIndex >= length
  ) {
    return 0;
  }
  const clampedSlot = Math.max(0, Math.min(length, insertionBeforeIndex));
  const raw = clampedSlot > fromIndex ? clampedSlot - 1 : clampedSlot;
  return Math.max(0, Math.min(length - 1, raw));
}

/**
 * Toggles an aisle id in a Set, returning a new Set for React state updates.
 */
export function toggleCollapsedSet(prevSet, aisleId) {
  const next = new Set(prevSet || []);
  if (next.has(aisleId)) {
    next.delete(aisleId);
  } else {
    next.add(aisleId);
  }
  return next;
}

/**
 * Ensures an aisle id is expanded (removed from the collapsed Set).
 */
export function expandAisleInSet(prevSet, aisleId) {
  if (!prevSet || !prevSet.has(aisleId)) return prevSet instanceof Set ? prevSet : new Set();
  const next = new Set(prevSet);
  next.delete(aisleId);
  return next;
}
