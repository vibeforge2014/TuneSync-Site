"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { prefersReducedMotion } from "../../../lib/spring";

type Format = "plain" | "line" | "word";
const START = 12.3;
const SUNG = 2.6;
const NEXT = 15.6;

const stamp = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${(s % 60).toFixed(2).padStart(5, "0")}`;

/**
 * One lyric line in three formats. The raw text above grows its tags in
 * place — the words never move, the timing is added around them — and the
 * preview below plays that format: nothing, the whole line, or a sweep that
 * follows each word and stops when the singing does.
 */
export default function LrcFigure({ line, cjk, labels, caption }: { line: string; cjk: boolean; labels: Record<Format, string>; caption: string }) {
  const [format, setFormat] = useState<Format>("word");
  const words = useMemo(() => {
    const units = cjk ? Array.from(line) : line.split(" ");
    const weights = units.map((u, k) => (k === units.length - 1 ? 2 : 1) * Math.max(1, cjk ? 1 : u.length * 0.4));
    const total = weights.reduce((a, b) => a + b, 0);
    let t = START;
    return units.map((u, k) => {
      const d = (weights[k] / total) * SUNG;
      const w = { text: u, start: t, end: t + d };
      t += d;
      return w;
    });
  }, [line, cjk]);

  const preview = useRef<HTMLParagraphElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = preview.current;
    if (!el) return;
    const spans = Array.from(el.querySelectorAll<HTMLElement>(".fig-lrc-w"));
    const reduced = prefersReducedMotion();
    const loop = NEXT - START + 1.2;
    let frame = 0;
    let visible = false;
    const t0 = performance.now();
    const paint = (time: number) => {
      if (clock.current) clock.current.textContent = stamp(time);
      spans.forEach((s, i) => {
        const w = words[i];
        const p =
          format === "plain" ? 0 : format === "line" ? (time >= START && time < NEXT ? 1 : 0) : Math.min(1, Math.max(0, (time - w.start) / (w.end - w.start)));
        s.style.setProperty("--p", p.toFixed(3));
      });
    };
    if (reduced) {
      paint(START + SUNG * 0.6);
      return;
    }
    const tick = (now: number) => {
      frame = 0;
      if (!visible) return;
      // Real time on a loop from just before the line to just after the next one starts.
      paint(START - 0.6 + (((now - t0) / 1000) % loop));
      frame = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !frame) frame = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
    };
  }, [format, words]);

  const formats: Format[] = ["plain", "line", "word"];
  return (
    <figure className="prose-figure fig fig-lrc" data-format={format}>
      <div className="fig-stage">
        <pre className="fig-lrc-raw" aria-label={labels[format]}>
          <span className="fig-tag fig-tag-line">[{stamp(START)}]</span>
          {words.map((w, i) => (
            <span key={i}>
              <span className="fig-tag fig-tag-word">&lt;{stamp(w.start)}&gt;</span>
              {w.text}
              {!cjk && i < words.length - 1 ? " " : ""}
            </span>
          ))}
          <span className="fig-tag fig-tag-word">&lt;{stamp(START + SUNG)}&gt;</span>
        </pre>
        <div className="fig-lrc-preview" aria-hidden>
          <span ref={clock} className="fig-lrc-clock">{stamp(START)}</span>
          <p ref={preview} className="fig-lrc-line">
            {words.map((w, i) => (
              <span key={i} className="fig-lrc-w">
                {w.text}
                {!cjk && i < words.length - 1 ? " " : ""}
              </span>
            ))}
          </p>
        </div>
      </div>
      <div className="fig-seg" role="radiogroup" aria-label={caption} style={{ ["--i" as string]: formats.indexOf(format), ["--n" as string]: 3 }}>
        <span className="fig-seg-thumb" aria-hidden />
        {formats.map((f) => (
          <button key={f} type="button" role="radio" aria-checked={format === f} onClick={() => setFormat(f)}>
            {labels[f]}
          </button>
        ))}
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
