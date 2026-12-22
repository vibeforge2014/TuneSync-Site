"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { record } from "../../lib/record";

const angleAt = (el: HTMLElement, x: number, y: number) => {
  const r = el.getBoundingClientRect();
  return (Math.atan2(y - (r.top + r.height / 2), x - (r.left + r.width / 2)) * 180) / Math.PI;
};

export const usePlaying = () => useSyncExternalStore(record.subscribe, record.isPlaying, () => false);

/**
 * The hero record. It idles slowly, but it is a physical object: grab it and it
 * follows your hand exactly, let go and it keeps the speed you gave it before the
 * motor takes over again. With the needle down the same motion drives the sound,
 * so dragging is scratching. A tap drops or lifts the needle.
 */
export default function Turntable({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const playing = usePlaying();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let grabbed = false;
    let pointerAngle = 0;
    let travel = 0;
    let downAt = 0;
    let movedAt = 0;
    let lastScroll = window.scrollY;
    let release: (() => void) | null = null;

    const draw = () => {
      el.style.setProperty("--disc-angle", `${record.angle % 360}deg`);
      el.style.setProperty("--beat", record.beat.toFixed(3));
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      e.preventDefault(); // no text selection while scratching
      grabbed = true;
      travel = 0;
      downAt = movedAt = performance.now();
      el.setPointerCapture(e.pointerId);
      el.dataset.dragging = "true";
      pointerAngle = angleAt(el, e.clientX, e.clientY);
      void record.prepare();
      record.grab();
    };
    const onMove = (e: PointerEvent) => {
      if (!grabbed) return;
      const a = angleAt(el, e.clientX, e.clientY);
      // Unwrap across the ±180° seam so the record never jumps a full turn.
      let delta = a - pointerAngle;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      pointerAngle = a;
      travel += Math.abs(delta);
      movedAt = performance.now();
      record.drag(delta);
    };
    const onUp = (e: PointerEvent) => {
      if (!grabbed) return;
      grabbed = false;
      delete el.dataset.dragging;
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
      const now = performance.now();
      // A hand that stopped before letting go leaves the record still.
      if (now - movedAt > 90) record.speed = 0;
      record.release();
      if (e.type === "pointerup" && travel < 2 && now - downAt < 300) record.toggle();
    };
    const onScroll = () => {
      const dy = window.scrollY - lastScroll;
      lastScroll = window.scrollY;
      record.nudge(Math.max(-0.08, Math.min(0.08, dy * 0.0016)));
    };

    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) release ??= record.onFrame(draw);
      else {
        release?.();
        release = null;
      }
    });
    io.observe(el);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      release?.();
      io.disconnect();
      if (grabbed) record.release();
      // Leaving the home page lifts the needle: no other page has a way to stop it.
      record.stop();
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div ref={ref} className={`hero-disc ${className}`} data-playing={playing || undefined} aria-hidden>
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
      {/* Units are percent of the disc. The needle tip lands at (23, 21) — NEEDLE_DEG in record.ts. */}
      <svg className="hero-arm" viewBox="0 0 100 100">
        <g className="hero-arm-swing">
          <path className="hero-arm-weight" d="M-20.6 -9.6 L-16.9 -7" />
          <path className="hero-arm-tube" d="M-18 -7.8 L10 11.9 Q14.5 15 17.4 16.8" />
          <path className="hero-arm-shell" d="M16.2 15.6 L22.4 20.5" />
          <circle className="hero-arm-stylus" cx="23" cy="21" r="0.75" />
        </g>
        <circle className="hero-arm-base" cx="-14" cy="-5" r="4.1" />
        <circle className="hero-arm-cap" cx="-14" cy="-5" r="1.7" />
      </svg>
    </div>
  );
}
