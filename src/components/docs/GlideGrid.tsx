"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { rectAnimator, rectIn } from "../../lib/spring";

/**
 * A grid of links with one highlight that glides to whatever you point at or
 * tab to — a single object moving across the grid rather than cells blinking.
 */
export default function GlideGrid({ className = "", children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const block = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root || !block.current) return;
    const a = rectAnimator(block.current, { k: 420, zeta: 0.84 });
    let current: HTMLElement | null = null;
    const go = (cell: HTMLElement | null) => {
      if (cell === current) return;
      current?.removeAttribute("data-glide");
      current = cell;
      if (!cell) {
        a.show(false);
        return;
      }
      cell.setAttribute("data-glide", "");
      if (!a.visible) a.reset();
      a.to(rectIn(root, cell));
      a.show(true);
    };
    const onOver = (e: PointerEvent) => go((e.target as Element).closest<HTMLElement>("a"));
    const onLeave = () => go(null);
    const onFocus = (e: FocusEvent) => {
      const cell = (e.target as Element).closest<HTMLElement>("a");
      if (cell?.matches(":focus-visible")) go(cell);
    };
    root.addEventListener("pointerover", onOver);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("focusin", onFocus);
    root.addEventListener("focusout", onLeave);
    return () => {
      a.destroy();
      root.removeEventListener("pointerover", onOver);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("focusin", onFocus);
      root.removeEventListener("focusout", onLeave);
    };
  }, []);

  return (
    <div ref={ref} className={`glide-grid ${className}`}>
      <span ref={block} className="glide-block" aria-hidden />
      {children}
    </div>
  );
}
