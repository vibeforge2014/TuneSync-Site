"use client";

import { useMemo, useState } from "react";

const GAP = 3.1;
const SUNG = [0.74, 0.66, 0.8, 0.6];
const BEFORE = 0.6;
const AFTER = 0.3;

/**
 * The window word-by-word timing uses for each line: from 0.6 s before the
 * line starts to 0.3 s after the next one starts. Pick a line and the window
 * slides to it; the heard words that fall inside light up — only those are
 * compared with that line's lyrics.
 */
export default function WindowDiagram({
  lines,
  cjk,
  labels,
  caption,
}: {
  lines: string[];
  cjk: boolean;
  labels: { line: string; before: string; after: string };
  caption: string;
}) {
  const song = useMemo(
    () =>
      lines.slice(0, 4).map((text, i) => {
        const start = 1 + i * GAP;
        const end = start + GAP * SUNG[i];
        const units = cjk ? Array.from(text) : text.split(" ");
        const step = (end - start) / units.length;
        return { start, end, words: units.map((u, k) => ({ text: u, t: start + step * (k + 0.5) })) };
      }),
    [lines, cjk],
  );
  const span = song[song.length - 1].start + GAP + 0.4;
  const x = (t: number) => `${(Math.min(span, Math.max(0, t)) / span) * 100}%`;
  const [sel, setSel] = useState(1);
  const from = song[sel].start - BEFORE;
  const to = sel < song.length - 1 ? song[sel + 1].start + AFTER : Math.max(song[sel].end, song[sel].start + 12) + AFTER;

  return (
    <figure className="prose-figure win">
      <div className="fig-stage win-stage">
        <div className="win-track">
          <span className="win-band" style={{ left: x(from), width: `calc(${x(to)} - ${x(from)})` }}>
            <span className="win-edge is-before">{labels.before}</span>
            <span className="win-edge is-after">{labels.after}</span>
          </span>
          {song.flatMap((l, li) =>
            l.words.map((w, wi) => {
              const inside = w.t >= from && w.t <= to;
              return <span key={`${li}-${wi}`} className="win-word" data-in={inside ? "" : undefined} style={{ left: x(w.t) }} title={w.text} />;
            }),
          )}
          <span className="win-axis" />
          {song.map((l, i) => (
            <button
              key={i}
              type="button"
              className="win-line"
              aria-pressed={sel === i}
              onClick={() => setSel(i)}
              style={{ left: x(l.start) }}
            >
              {labels.line.replace("{n}", String(i + 1))}
            </button>
          ))}
        </div>
        <p className="win-text" aria-live="polite">
          {song[sel].words.map((w, i) => (
            <span key={`${sel}-${i}`} style={{ ["--i" as string]: i }}>
              {w.text}
              {!cjk && i < song[sel].words.length - 1 ? " " : ""}
            </span>
          ))}
        </p>
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
