import React, { useRef, useState } from "react";
import {
  SWIPE_TRIGGER_PX,
  clampSwipeOffset,
  detectSwipeAxis,
  resolveSwipeAction,
} from "../lib/interactions.js";
import { IconCheck, IconTrash, IconUndo } from "./Icons.jsx";

export function SwipeableItemRow({
  children,
  className = "",
  itemName = "item",
  isChecked = false,
  disabled = false,
  onSwipeRight,
  onSwipeLeft,
  testId,
}) {
  const [offsetX, setOffsetX] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);

  const trackRef = useRef({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    axis: null,
    lastOffset: 0,
  });
  const suppressClickRef = useRef(false);

  const direction = offsetX > 4 ? "right" : offsetX < -4 ? "left" : null;
  const armed = Math.abs(offsetX) >= SWIPE_TRIGGER_PX;

  function shouldIgnoreTarget(target) {
    if (!target || typeof target.closest !== "function") return false;
    return Boolean(
      target.closest(
        ".item-drag-handle, .check-btn, .photo-badge-btn, [data-no-swipe]"
      )
    );
  }

  function handlePointerDown(e) {
    if (disabled || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (shouldIgnoreTarget(e.target)) return;
    trackRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      axis: null,
      lastOffset: 0,
    };
  }

  function handlePointerMove(e) {
    const t = trackRef.current;
    if (!t.active || e.pointerId !== t.pointerId) return;

    const dx = e.clientX - t.startX;
    const dy = e.clientY - t.startY;

    if (!t.axis) {
      const axis = detectSwipeAxis(dx, dy);
      if (!axis) return;
      if (axis === "vertical") {
        // Yield immediately to native vertical scrolling
        t.active = false;
        return;
      }
      t.axis = "horizontal";
      suppressClickRef.current = true;
      setIsSwiping(true);
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore if capture is unavailable (synthetic events)
      }
    }

    if (t.axis === "horizontal") {
      e.preventDefault?.();
      const clamped = clampSwipeOffset(dx);
      t.lastOffset = clamped;
      setOffsetX(clamped);
    }
  }

  function finishSwipe(e, cancelled = false) {
    const t = trackRef.current;
    if (!t.active || (e && e.pointerId !== t.pointerId)) return;

    const wasHorizontal = t.axis === "horizontal";
    const finalOffset = t.lastOffset;

    t.active = false;
    t.pointerId = null;
    t.axis = null;
    t.lastOffset = 0;

    if (!wasHorizontal) return;

    setIsSwiping(false);
    setOffsetX(0);

    // Prevent the trailing click from opening the item editor after a swipe
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 60);

    if (cancelled) return;

    const action = resolveSwipeAction(finalOffset);
    if (action === "check") {
      onSwipeRight?.();
    } else if (action === "remove") {
      onSwipeLeft?.();
    }
  }

  function handleClickCapture(e) {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  return (
    <div
      className={`swipe-row ${className} ${direction ? `swiping-${direction}` : ""} ${armed ? "is-armed" : ""}`}
      data-testid={testId}
      data-swipe-state={direction || "idle"}
      data-swipe-armed={armed ? "true" : "false"}
    >
      <div className="swipe-action-backdrop swipe-action-left" aria-hidden="true">
        <span className="swipe-action-content">
          {isChecked ? <IconUndo size={17} /> : <IconCheck size={17} />}
          <span>{isChecked ? "Put Back" : "In Cart"}</span>
        </span>
      </div>
      <div className="swipe-action-backdrop swipe-action-right" aria-hidden="true">
        <span className="swipe-action-content">
          <span>Remove</span>
          <IconTrash size={17} />
        </span>
      </div>
      <div
        className={`swipe-row-foreground ${isSwiping ? "is-swiping" : ""}`}
        style={{
          transform: offsetX !== 0 ? `translate3d(${offsetX}px, 0, 0)` : undefined,
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishSwipe(e, false)}
        onPointerCancel={(e) => finishSwipe(e, true)}
        onClickCapture={handleClickCapture}
        aria-label={undefined}
        data-swipe-item={itemName}
      >
        {children}
      </div>
    </div>
  );
}
