"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { prefersReducedMotion } from "../../../lib/spring";

type View = "mix" | "vocal" | "backing";
const VIEWS: View[] = ["mix", "vocal", "backing"];
const COLS = 72;
const ROWS = 36;
const MELODY = [9, 9, 11, 12, 12, 11, 9, 8, 8, 9, 11, 11, 13, 12, 11, 9, 9, 8];

/** Rows at or above this one are beyond the model's 2048 bins (≈14.7 kHz): it leaves them all to the backing. */
const CUTOFF = Math.round(ROWS * (2048 / 3073));

/** A made-up but realistic-looking spectrogram: a sung melody with harmonics over bass, pads and drums. */
function build() {
  const vocal = new Float32Array(COLS * ROWS);
  const other = new Float32Array(COLS * ROWS);
  let seed = 3;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let c = 0; c < COLS; c++) {
    const note = MELODY[Math.floor((c / COLS) * MELODY.length)];
    const singing = c % 24 < 19; // breaths between phrases
    for (let r = 0; r < ROWS; r++) {
      const i = r * COLS + c;
      // Vocal: a fundamental and its harmonics, fading upward.
      let v = 0;
      if (singing) for (let h = 1; h <= 6; h++) {
        const row = note * h * 0.62;
        v += Math.exp(-((r - row) ** 2) / 0.9) * (1 / h);
      }
      // Backing: bass low down, a soft pad in the middle, a kick and hats every beat.
      let o = Math.exp(-((r - 2) ** 2) / 3) * 0.8 + Math.exp(-((r - 16) ** 2) / 40) * 0.18;
      if (c % 8 === 0) o += 0.55 * Math.exp(-r / 14);
      if (c % 4 === 2) o += 0.35 * Math.exp(-((r - 30) ** 2) / 18);
      o += rand() * 0.05;
      vocal[i] = Math.min(1, v);
      other[i] = Math.min(1, o);
    }
  }
  return { vocal, other };
}

/**
 * One spectrogram, three readings. Switching views doesn't swap pictures:
 * every cell eases from its old value to its new one, sweeping left to right,
 * so you can watch the model lift the vocal out of the mix — and see that
 * the backing is exactly what's left. Above the model's top bin the vocal
 * is empty, and everything there stays with the backing.
 */
export default function MaskFigure({ labels, caption, cutoff }: { labels: Record<View, string>; caption: string; cutoff: string }) {
  const { vocal, other } = useMemo(build, []);
  const views = useMemo(() => {
    const mix = new Float32Array(COLS * ROWS);
    const voc = new Float32Array(COLS * ROWS);
    const back = new Float32Array(COLS * ROWS);
    for (let i = 0; i < mix.length; i++) {
      const r = Math.floor(i / COLS);
      const m = Math.min(1, vocal[i] + other[i]);
      // The model's estimate of the vocal (none above its top bin); backing = mix − vocal.
      const v = r >= CUTOFF ? 0 : Math.min(m, vocal[i]);
      mix[i] = m;
      voc[i] = v;
      back[i] = m - v;
    }
    return { mix, vocal: voc, backing: back } as Record<View, Float32Array>;
  }, [vocal, other]);

  const [view, setView] = useState<View>("mix");
  const canvas = useRef<HTMLCanvasElement>(null);
  const shown = useRef<Float32Array | null>(null);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const css = getComputedStyle(cv);
    const tint = css.getPropertyValue(`--ink-${view}`);
    const from = shown.current ?? views[view].slice();
    const to = views[view];
    const cur = new Float32Array(from);
    const draw = (vals: Float32Array) => {
      const w = cv.width / COLS;
      const h = cv.height / ROWS;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = tint.trim() || "#f0643c";
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
          const v = vals[r * COLS + c];
          if (v < 0.02) continue;
          ctx.globalAlpha = Math.min(1, v * 1.1);
          ctx.fillRect(c * w + 0.5, (ROWS - 1 - r) * h + 0.5, w - 1, h - 1);
        }
      ctx.globalAlpha = 1;
    };
    if (prefersReducedMotion() || !shown.current) {
      shown.current = to.slice();
      draw(to);
      return;
    }
    // Each column starts a little after the one to its left; each cell eases out.
    const DUR = 420;
    const STAGGER = 5;
    const t0 = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      let done = true;
      for (let c = 0; c < COLS; c++) {
        const p = Math.min(1, Math.max(0, (now - t0 - c * STAGGER) / DUR));
        if (p < 1) done = false;
        const e = 1 - Math.pow(1 - p, 3);
        for (let r = 0; r < ROWS; r++) {
          const i = r * COLS + c;
          cur[i] = from[i] + (to[i] - from[i]) * e;
        }
      }
      shown.current = cur;
      draw(cur);
      if (!done) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [view, views]);

  return (
    <figure className="prose-figure fig fig-mask" data-view={view}>
      <div className="fig-stage">
        <canvas ref={canvas} className="fig-canvas" width={COLS * 10} height={ROWS * 8} role="img" aria-label={`${labels[view]} — ${caption}`} />
        <span className="fig-axis fig-axis-y" aria-hidden>Hz</span>
        <span className="fig-cutoff" aria-hidden style={{ ["--cut" as string]: 1 - CUTOFF / ROWS }}>
          <span>{cutoff}</span>
        </span>
        <span className="fig-axis fig-axis-x" aria-hidden>t</span>
      </div>
      <div className="fig-seg" role="radiogroup" aria-label={caption} style={{ ["--i" as string]: VIEWS.indexOf(view), ["--n" as string]: 3 }}>
        <span className="fig-seg-thumb" aria-hidden />
        {VIEWS.map((v) => (
          <button key={v} type="button" role="radio" aria-checked={view === v} onClick={() => setView(v)}>
            {labels[v]}
          </button>
        ))}
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
