"use client";

import { useEffect, useRef } from "react";

/** One revolution every 34s at rest — the old CSS spin speed, in deg/ms. */
const IDLE_SPEED = 360 / 34000;
/** How hard the "motor" pulls the platter back to idle speed (per second). */
const MOTOR = 1.6;

const angleAt = (el: HTMLElement, x: number, y: number) => {
  const r = el.getBoundingClientRect();
  return (Math.atan2(y - (r.top + r.height / 2), x - (r.left + r.width / 2)) * 180) / Math.PI;
};

/**
 * The hero record. It idles at a constant speed, but it is a physical object:
 * grab it and it follows your hand exactly (scratching), let go and it keeps
 * the speed you gave it, then the motor eases it back to idle. Scrolling the
 * page nudges it too, so the record answers every input on the page.
 */
export default function Turntable({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let angle = 0;
    let speed = reduced ? 0 : IDLE_SPEED; // deg per ms
    let dragging = false;
    let grabOffset = 0;
    let lastPointerAngle = 0;
    let lastPointerTime = 0;
    let frame = 0;
    let last = performance.now();
    let visible = true;
    let lastScroll = window.scrollY;

    const write = () => el.style.setProperty("--disc-angle", `${angle}deg`);

    const tick = (now: number) => {
      frame = 0;
      const dt = Math.min(48, now - last);
      last = now;
      if (!dragging) {
        // First-order motor: frame-rate independent pull toward idle speed.
        const target = reduced ? 0 : IDLE_SPEED;
        speed += (target - speed) * (1 - Math.exp((-dt / 1000) * MOTOR));
        angle += speed * dt;
      }
      write();
      const settled = reduced && Math.abs(speed) < 0.0005 && !dragging;
      if (visible && !settled) frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!frame && visible) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      e.preventDefault(); // no text selection while scratching
      dragging = true;
      el.setPointerCapture(e.pointerId);
      el.dataset.dragging = "true";
      const a = angleAt(el, e.clientX, e.clientY);
      grabOffset = angle - a;
      lastPointerAngle = a;
      lastPointerTime = performance.now();
      speed = 0;
      wake();
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const now = performance.now();
      const a = angleAt(el, e.clientX, e.clientY);
      // Unwrap across the ±180° seam so the record never jumps a full turn.
      let delta = a - lastPointerAngle;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      grabOffset -= a - lastPointerAngle - delta;
      angle = a + grabOffset;
      const dt = Math.max(1, now - lastPointerTime);
      // Smooth the release velocity so one jittery sample can't fling it.
      speed = speed * 0.6 + (delta / dt) * 0.4;
      lastPointerAngle = a;
      lastPointerTime = now;
    };
    const onUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      delete el.dataset.dragging;
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
      // A hand that stopped before letting go leaves the record still.
      if (performance.now() - lastPointerTime > 90) speed = 0;
      speed = Math.max(-2.4, Math.min(2.4, speed));
      wake();
    };
    const onScroll = () => {
      const dy = window.scrollY - lastScroll;
      lastScroll = window.scrollY;
      if (reduced || dragging) return;
      speed += Math.max(-0.08, Math.min(0.08, dy * 0.0016));
      wake();
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
    });
    io.observe(el);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    window.addEventListener("scroll", onScroll, { passive: true });
    write();
    wake();

    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div ref={ref} className={`hero-disc ${className}`} aria-hidden>
      <div className="hero-disc-platter">
        <svg className="hero-disc-label" viewBox="0 0 200 200">
          <defs>
            <path id="disc-label-arc" d="M100,100 m-72,0 a72,72 0 1,1 144,0 a72,72 0 1,1 -144,0" />
          </defs>
          <circle cx="100" cy="100" r="96" className="hero-disc-label-paper" />
          <text className="hero-disc-label-text">
            <textPath href="#disc-label-arc" startOffset="0">TUNESYNC · SIDE A · 33⅓ RPM · LOSSLESS · LOCAL FIRST ·</textPath>
          </text>
          <rect x="96" y="38" width="8" height="24" rx="4" className="hero-disc-label-mark" />
          <circle cx="100" cy="100" r="13" className="hero-disc-label-hole" />
        </svg>
      </div>
    </div>
  );
}
