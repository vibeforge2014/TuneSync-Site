"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { prefersReducedMotion } from "../../lib/spring";

/** Where on screen a step counts as "reached" — a little below the middle, where eyes rest. */
const LINE = 0.62;

/**
 * A step list whose rail fills as you read. The fill is tied to scroll
 * position, so it moves exactly as far as you scroll; each number lights up
 * the moment the fill reaches it.
 */
export default function StepsRail({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const ol = ref.current;
    if (!ol) return;
    const reduced = prefersReducedMotion();
    const steps = Array.from(ol.querySelectorAll<HTMLElement>(":scope > .doc-step"));
    const badges = steps.map((s) => s.querySelector<HTMLElement>(".doc-step-index")!);
    if (badges.length < 2) return;

    let railTop = 0;
    let railH = 0;
    let centres: number[] = [];
    const layout = () => {
      const top = ol.getBoundingClientRect().top;
      centres = badges.map((b) => {
        const r = b.getBoundingClientRect();
        return r.top + r.height / 2 - top;
      });
      railTop = centres[0];
      railH = centres[centres.length - 1] - railTop;
      ol.style.setProperty("--rail-top", `${railTop}px`);
      ol.style.setProperty("--rail-h", `${railH}px`);
    };

    let target = 0;
    let current = 0;
    let frame = 0;
    let last = performance.now();
    const write = () => {
      ol.style.setProperty("--fill", `${current}`);
      const reached = railTop + current * railH + 0.5;
      steps.forEach((s, i) => s.toggleAttribute("data-lit", centres[i] <= reached));
    };
    const tick = (now: number) => {
      frame = 0;
      const dt = Math.min(48, now - last);
      last = now;
      // A short exponential settle turns wheel notches into a continuous pour.
      current += (target - current) * (reduced ? 1 : 1 - Math.exp((-dt / 1000) * 16));
      if (Math.abs(target - current) < 0.0008) current = target;
      write();
      if (current !== target) frame = requestAnimationFrame(tick);
    };
    const measure = () => {
      const top = ol.getBoundingClientRect().top;
      const line = window.innerHeight * LINE;
      target = railH > 0 ? Math.min(1, Math.max(0, (line - top - railTop) / railH)) : 0;
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };

    let watching = false;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !watching) {
        watching = true;
        window.addEventListener("scroll", measure, { passive: true });
      } else if (!entry.isIntersecting && watching) {
        watching = false;
        window.removeEventListener("scroll", measure);
      }
      measure();
    }, { rootMargin: "20% 0px" });
    const ro = new ResizeObserver(() => {
      layout();
      measure();
    });

    layout();
    measure();
    io.observe(ol);
    ro.observe(ol);
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("scroll", measure);
    };
  }, []);

  return (
    <ol ref={ref} className="doc-steps">
      {children}
    </ol>
  );
}
