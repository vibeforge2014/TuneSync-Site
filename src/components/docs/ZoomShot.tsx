"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import { prefersReducedMotion, settled, spring, stepSpring, type Spring } from "../../lib/spring";

type Box = { left: number; top: number; width: number; height: number };

/** Where the enlarged shot sits: centred, as tall as the window comfortably allows. */
function stageBox(aspect: number): Box {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let height = Math.min(vh * 0.88, 1000);
  let width = height * aspect;
  if (width > vw * 0.92) {
    width = vw * 0.92;
    height = width / aspect;
  }
  return { left: (vw - width) / 2, top: (vh - height) / 2, width, height };
}

/**
 * A doc screenshot you can pick up. Clicking lifts this very image out of the
 * page and brings it forward; dragging it down lets it shrink and follow your
 * hand, and letting go either drops it back into its slot in the article or
 * springs it back to centre, depending on how far and how fast you threw it.
 */
export default function ZoomShot({ src, alt }: { src: string; alt: string }) {
  const t = useTranslations("docsNav");
  const button = useRef<HTMLButtonElement>(null);
  const thumb = useRef<HTMLImageElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const big = useRef<HTMLImageElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const ctl = useRef<{ close: (vx?: number, vy?: number) => void } | null>(null);

  const onOpen = useCallback(() => setOpen(true), []);

  useLayoutEffect(() => {
    if (!open) return;
    const img = big.current;
    const root = layer.current;
    const th = thumb.current;
    if (!img || !root || !th) return;
    const reduced = prefersReducedMotion();
    const aspect = th.naturalWidth && th.naturalHeight ? th.naturalWidth / th.naturalHeight : th.offsetWidth / th.offsetHeight;

    let box = stageBox(aspect);
    const place = () => {
      img.style.left = `${box.left}px`;
      img.style.top = `${box.top}px`;
      img.style.width = `${box.width}px`;
      img.style.height = `${box.height}px`;
    };
    // The thumbnail's pose expressed as a transform of the big image.
    const thumbPose = () => {
      const r = th.getBoundingClientRect();
      return {
        x: r.left + r.width / 2 - (box.left + box.width / 2),
        y: r.top + r.height / 2 - (box.top + box.height / 2),
        s: r.width / box.width,
      };
    };
    const radius = parseFloat(getComputedStyle(th).borderTopLeftRadius) || 0;

    const p0 = thumbPose();
    const tx: Spring = spring(p0.x);
    const ty: Spring = spring(p0.y);
    const sc: Spring = spring(p0.s);
    const bg: Spring = spring(0);
    tx.target = 0;
    ty.target = 0;
    sc.target = 1;
    bg.target = 1;
    let closing = false;
    let frame = 0;
    let last = performance.now();

    const write = () => {
      img.style.transform = `translate3d(${tx.x}px, ${ty.x}px, 0) scale(${sc.x})`;
      // Keep the corner radius looking like the thumbnail's at every size.
      img.style.borderRadius = `${radius / Math.max(0.05, sc.x)}px`;
      root.style.setProperty("--bg", `${Math.min(1, Math.max(0, bg.x))}`);
    };
    const finish = () => {
      th.style.visibility = "";
      setOpen(false);
      requestAnimationFrame(() => button.current?.focus({ preventScroll: true }));
    };
    const tick = (now: number) => {
      frame = 0;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!drag) {
        if (reduced) {
          for (const s of [tx, ty, sc, bg]) {
            s.x = s.target;
            s.v = 0;
          }
        } else {
          stepSpring(tx, 240, 0.86, dt);
          stepSpring(ty, 240, 0.86, dt);
          stepSpring(sc, 240, 0.86, dt);
          stepSpring(bg, 300, 1, dt);
        }
      }
      write();
      const still = settled(tx, 0.3) && settled(ty, 0.3) && settled(sc, 0.0008) && settled(bg, 0.003);
      if (still && !drag) {
        if (closing) finish();
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const close = (vx = 0, vy = 0) => {
      if (closing) return;
      closing = true;
      const p = thumbPose(); // re-measured: the page may have moved underneath
      tx.target = p.x;
      ty.target = p.y;
      sc.target = p.s;
      bg.target = 0;
      tx.v = vx;
      ty.v = vy;
      wake();
    };
    ctl.current = { close };

    // ---- drag to dismiss ----------------------------------------------------
    let drag: { id: number; x0: number; y0: number; lx: number; ly: number; lt: number; vx: number; vy: number; moved: boolean } | null = null;
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || closing || e.target !== img) return;
      drag = { id: e.pointerId, x0: e.clientX - tx.x, y0: e.clientY - ty.x, lx: e.clientX, ly: e.clientY, lt: performance.now(), vx: 0, vy: 0, moved: false };
      try {
        img.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic pointers can't be captured */
      }
      e.preventDefault();
    };
    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const x = e.clientX - drag.x0;
      const y = e.clientY - drag.y0;
      if (!drag.moved && Math.hypot(e.clientX - drag.lx, e.clientY - drag.ly) > 4) drag.moved = true;
      const now = performance.now();
      const dt = Math.max(1, now - drag.lt) / 1000;
      drag.vx = drag.vx * 0.4 + ((e.clientX - drag.lx) / dt) * 0.6;
      drag.vy = drag.vy * 0.4 + ((e.clientY - drag.ly) / dt) * 0.6;
      drag.lx = e.clientX;
      drag.ly = e.clientY;
      drag.lt = now;
      // Follows the hand exactly; pulling down also shrinks it and lets the page show through.
      const down = Math.max(0, y);
      tx.x = x;
      ty.x = y;
      sc.x = 1 - Math.min(0.4, down / (window.innerHeight * 1.4));
      bg.x = 1 - Math.min(0.9, Math.hypot(x, y) / (window.innerHeight * 0.55));
      wake();
    };
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      const vx = performance.now() - d.lt > 80 ? 0 : d.vx;
      const vy = performance.now() - d.lt > 80 ? 0 : d.vy;
      if (!d.moved) return close();
      if (ty.x > 120 || vy > 650 || Math.hypot(tx.x, ty.x) > window.innerHeight * 0.3) close(vx, vy);
      else {
        tx.v = vx;
        ty.v = vy;
        wake();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (Math.abs(e.deltaY) > 4) close(0, -e.deltaY * 8);
    };
    const onResize = () => {
      box = stageBox(aspect);
      place();
      if (closing) close();
    };

    place();
    write();
    th.style.visibility = "hidden"; // it has been picked up, not copied
    closeBtn.current?.focus({ preventScroll: true });
    wake();
    root.addEventListener("pointerdown", onDown);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onUp);
    root.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      th.style.visibility = "";
      ctl.current = null;
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onUp);
      root.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  // Trap Tab inside the dialog: its only control is Close.
  useEffect(() => {
    if (!open) return;
    const onTab = (e: KeyboardEvent) => {
      if (e.key === "Tab") {
        e.preventDefault();
        closeBtn.current?.focus();
      }
    };
    window.addEventListener("keydown", onTab);
    return () => window.removeEventListener("keydown", onTab);
  }, [open]);

  return (
    <>
      <button ref={button} type="button" className="doc-shot-zoom" onClick={onOpen} aria-label={`${t("zoomIn")}: ${alt}`} aria-haspopup="dialog">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={thumb} src={src} alt={alt} className="doc-shot-img" />
      </button>
      {open &&
        createPortal(
          <div ref={layer} className="zoom-layer" role="dialog" aria-modal="true" aria-label={alt}>
            <div className="zoom-backdrop" onClick={() => ctl.current?.close()} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img ref={big} src={src} alt="" className="zoom-img" draggable={false} />
            <button ref={closeBtn} type="button" className="zoom-close" aria-label={t("zoomClose")} onClick={() => ctl.current?.close()}>
              <X className="size-5" />
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}
