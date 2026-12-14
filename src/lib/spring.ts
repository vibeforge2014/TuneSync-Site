/**
 * Tiny spring toolkit shared by the docs interactions. Every animation here is
 * a value chasing a target, so any motion can be interrupted mid-flight and
 * redirected without a jump: the velocity simply carries over.
 */
export type Spring = { x: number; v: number; target: number };

export const spring = (x = 0): Spring => ({ x, v: 0, target: x });

/** Semi-implicit Euler in ≤ 1/240 s sub-steps, so stiff springs stay stable on slow frames. */
export function stepSpring(s: Spring, k: number, zeta: number, dt: number) {
  const c = 2 * Math.sqrt(k) * zeta;
  for (let t = dt; t > 0; t -= 1 / 240) {
    const h = Math.min(t, 1 / 240);
    s.v += (k * (s.target - s.x) - c * s.v) * h;
    s.x += s.v * h;
  }
}

export const settled = (s: Spring, eps: number) => Math.abs(s.target - s.x) < eps && Math.abs(s.v) < eps * 10;

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export type Rect = { x: number; y: number; w: number; h: number };

/**
 * Drives one absolutely positioned element (a highlight, an indicator) to a
 * rectangle inside its container on springs. It is one object that travels —
 * never a fade-out here and a fade-in there.
 */
export function rectAnimator(el: HTMLElement, { k = 380, zeta = 0.82 } = {}) {
  const x = spring();
  const y = spring();
  const w = spring();
  const h = spring();
  const o = spring();
  const all = [x, y, w, h];
  const reduced = prefersReducedMotion();
  let frame = 0;
  let last = 0;
  let placed = false;

  const write = () => {
    el.style.transform = `translate3d(${x.x}px, ${y.x}px, 0)`;
    el.style.width = `${Math.max(0, w.x)}px`;
    el.style.height = `${Math.max(0, h.x)}px`;
    el.style.opacity = `${Math.min(1, Math.max(0, o.x))}`;
  };
  const tick = (now: number) => {
    frame = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (reduced) {
      for (const s of [...all, o]) {
        s.x = s.target;
        s.v = 0;
      }
    } else {
      for (const s of all) stepSpring(s, k, zeta, dt);
      stepSpring(o, 420, 1, dt);
    }
    write();
    if (!all.every((s) => settled(s, 0.05)) || !settled(o, 0.002)) frame = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  return {
    /** Travel to `r`. The very first placement (or `instant`) lands without travelling. */
    to(r: Rect, instant = false) {
      const jump = instant || !placed;
      placed = true;
      x.target = r.x;
      y.target = r.y;
      w.target = r.w;
      h.target = r.h;
      if (jump) for (const s of all) {
        s.x = s.target;
        s.v = 0;
      }
      wake();
    },
    show(on: boolean) {
      o.target = on ? 1 : 0;
      wake();
    },
    /** Forget the position, so the next `to` appears in place instead of sliding in from a stale spot. */
    reset() {
      placed = false;
    },
    get visible() {
      return o.target > 0;
    },
    destroy() {
      cancelAnimationFrame(frame);
    },
  };
}

/** `child`'s box relative to `container`, ignoring scroll. */
export function rectIn(container: HTMLElement, child: HTMLElement): Rect {
  const a = container.getBoundingClientRect();
  const b = child.getBoundingClientRect();
  return { x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height };
}
