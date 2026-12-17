"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, Languages, Minus, Pause, Play, Plus, Sparkles } from "lucide-react";
import Reveal from "./Reveal";

const BPM = 84;
const BEAT = 60 / BPM;
const LINE_BEATS = 6;
const INTRO_BEATS = 6;
const GAP_BEATS = 8;
const OUTRO_BEATS = 4;
/** Lines per verse; an instrumental break separates the two verses. */
const VERSE = 4;
/** How long each stage of word-by-word generation takes in the demo, in ms. */
const GEN_STAGES = [1200, 1000, 900];
const GEN_TOTAL = GEN_STAGES.reduce((a, b) => a + b, 0);
/** Share of its bar each line is actually sung for: phrases vary, and singers stop before the bar ends. */
const SUNG = [0.74, 0.66, 0.8, 0.55, 0.72, 0.62, 0.78, 0.56];

type Word = { text: string; start: number; end: number };
type Line = { start: number; vocalEnd: number; words: Word[]; translation: string };
type Row = { kind: "line"; line: number; start: number } | { kind: "gap"; start: number; end: number };
type Mode = "line" | "word";
type Gen = "idle" | "running" | "done" | "ready";

const fmt = (s: number) => {
  const v = Math.max(0, Math.floor(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
};
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

function buildTimeline(texts: string[], translations: string[], cjk: boolean) {
  const lines: Line[] = texts.map((text, i) => {
    const start = (INTRO_BEATS + i * LINE_BEATS + (i >= VERSE ? GAP_BEATS : 0)) * BEAT;
    const vocalEnd = start + LINE_BEATS * BEAT * SUNG[i % SUNG.length];
    // CJK lyrics are timed per character, Latin per word (keeping the trailing space).
    const units = cjk ? Array.from(text) : text.split(/(?<=\s)/);
    const weights = units.map((u, k) => {
      const base = u.trim() ? Math.max(1, u.trim().length * (cjk ? 1 : 0.35) + (cjk ? 0 : 1)) : 0.3;
      if (k === units.length - 1) return base * 2.4; // the last word is held
      if (k === 0) return base * 0.8;
      return base;
    });
    const total = weights.reduce((a, b) => a + b, 0);
    let cursor = start;
    const words = units.map((u, k) => {
      const d = (weights[k] / total) * (vocalEnd - start);
      const w = { text: u, start: cursor, end: cursor + d };
      cursor += d;
      return w;
    });
    return { start, vocalEnd, words, translation: translations[i] ?? "" };
  });
  const rows: Row[] = [{ kind: "gap", start: 0, end: lines[0].start }];
  lines.forEach((l, i) => {
    rows.push({ kind: "line", line: i, start: l.start });
    if (i === VERSE - 1 && lines[i + 1]) rows.push({ kind: "gap", start: l.vocalEnd + 0.35, end: lines[i + 1].start });
  });
  const duration = (INTRO_BEATS + lines.length * LINE_BEATS + GAP_BEATS + OUTRO_BEATS) * BEAT;
  return { lines, rows, duration };
}

/**
 * A working miniature of TuneSync's lyrics. It starts with line-synced
 * lyrics; "Generate Word-by-Word Lyrics" runs the same three stages as the
 * app inside one capsule that grows out of the button, and the result is
 * adopted in place — the column doesn't reload, only the sweep changes. The
 * sweep follows sung timing and stops when the singer does, instrumental
 * breaks breathe and count in, translations fold in under each line, and the
 * timing capsule shifts every line by ear. No audio: the clock is the song.
 */
export default function LiveLyrics() {
  const t = useTranslations("home.live");
  const locale = useLocale();
  // t.raw returns fresh arrays each render; key the timeline on content instead.
  const textKey = JSON.stringify([t.raw("lines"), t.raw("translations")]);
  const { lines, rows, duration } = useMemo(() => {
    const [texts, trans] = JSON.parse(textKey) as [string[], string[]];
    return buildTimeline(texts, trans, locale.startsWith("zh"));
  }, [textKey, locale]);

  const section = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [mode, setMode] = useState<Mode>("line");
  const [gen, setGen] = useState<Gen>("idle");
  const [stage, setStage] = useState(0);
  const [showTrans, setShowTrans] = useState(false);
  const [offset, setOffset] = useState(0);
  const api = useRef({
    seek: (_t: number) => {},
    setPlaying: (_p: boolean) => {},
    setMode: (_m: Mode) => {},
    setOffset: (_o: number) => {},
    setTranslations: (_on: boolean) => {},
    userPaused: false,
  });

  useEffect(() => {
    const root = section.current;
    const vp = viewport.current;
    const bar = track.current;
    if (!root || !vp || !bar) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rowEls = Array.from(vp.querySelectorAll<HTMLElement>(".live-row"));
    const wordEls = rowEls.map((r) => Array.from(r.querySelectorAll<HTMLElement>(".live-word")));
    const dotEls = rowEls.map((r) => Array.from(r.querySelectorAll<HTMLElement>(".live-dot")));
    const elapsedEl = root.querySelector<HTMLElement>(".live-elapsed")!;
    const remainEl = root.querySelector<HTMLElement>(".live-remaining")!;

    let time = lines[1].start - 0.6; // open mid-song, a breath before line two
    let lyricOffset = 0;
    let lyricMode: Mode = "line";
    let isPlaying = false;
    let inView = false;
    let scrubbing = false;
    let frame = 0;
    let last = performance.now();
    let activeRow = -2;
    let shownSecond = -1;
    const pos = rowEls.map(() => 0);
    const vel = rowEls.map(() => 0);
    let tops = rowEls.map((el) => el.offsetTop);

    const rowAt = (lt: number) => {
      let idx = -1;
      for (let i = 0; i < rows.length; i++) if (lt >= rows[i].start - 0.15) idx = i;
      return idx;
    };
    const anchor = () => vp.clientHeight * 0.3;

    const paint = (dt: number, snap: boolean) => {
      const lt = time - lyricOffset; // the offset moves the lyrics, not the music
      const idx = rowAt(lt);
      if (idx !== activeRow) {
        activeRow = idx;
        rowEls.forEach((el, i) => {
          el.style.setProperty("--dist", `${Math.min(idx < 0 ? i + 1 : Math.abs(i - idx), 4)}`);
          el.toggleAttribute("data-active", i === idx);
        });
      }
      rows.forEach((row, i) => {
        if (Math.abs(i - idx) > 1 && !snap) return;
        if (row.kind === "line") {
          const words = lines[row.line].words;
          wordEls[i].forEach((w, k) => {
            // Line-synced lyrics light the whole line at once; word timing sweeps it.
            const p = lyricMode === "line" ? (i === idx ? 1 : 0) : clamp((lt - words[k].start) / (words[k].end - words[k].start));
            w.style.setProperty("--p", p.toFixed(3));
          });
        } else {
          // Breathe through the break, then light one dot per second before the next line.
          dotEls[i].forEach((d, k) => d.toggleAttribute("data-lit", i === idx && lt >= row.end - 3 + k));
        }
      });

      const target = anchor() - tops[Math.max(0, idx)];
      rowEls.forEach((el, i) => {
        if (snap || reduced) {
          pos[i] = target;
          vel[i] = 0;
        } else {
          // Rows further from the focus get softer springs, so the column ripples.
          const w = 15 - Math.min(Math.abs(i - Math.max(0, idx)), 5) * 1.6;
          const a = w * w * (target - pos[i]) - 2 * 0.86 * w * vel[i];
          vel[i] += a * dt;
          pos[i] += vel[i] * dt;
        }
        el.style.transform = `translate3d(0, ${pos[i].toFixed(2)}px, 0)`;
      });

      // Beat pulse on the music clock: a sharp attack and exponential release.
      const phase = (((time % BEAT) + BEAT) % BEAT) / BEAT;
      root.style.setProperty("--beat", isPlaying && !reduced ? Math.exp(-phase * 5).toFixed(3) : "0");
      root.style.setProperty("--progress", (time / duration).toFixed(4));
      bar.setAttribute("aria-valuenow", String(Math.floor(time)));
      bar.setAttribute("aria-valuetext", fmt(time));
      const sec = Math.floor(time);
      if (sec !== shownSecond) {
        shownSecond = sec;
        elapsedEl.textContent = fmt(time);
        remainEl.textContent = `-${fmt(duration - time)}`;
      }
    };

    const settled = () => {
      const target = anchor() - tops[Math.max(0, activeRow)];
      return vel.every((v) => Math.abs(v) < 0.02) && pos.every((p) => Math.abs(p - target) < 0.3);
    };
    const tick = (now: number) => {
      frame = 0;
      const dt = Math.min(48, now - last) / 1000;
      last = now;
      if (isPlaying && !scrubbing) {
        time += dt;
        if (time >= duration) time = 0;
      }
      paint(dt, false);
      if ((isPlaying && inView) || !settled()) frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };

    const setPlay = (p: boolean) => {
      isPlaying = p;
      setPlaying(p);
      wake();
    };
    const seek = (tm: number) => {
      time = clamp(tm, 0, duration - 0.01);
      wake();
    };
    api.current.seek = seek;
    api.current.setPlaying = setPlay;
    api.current.setMode = (m) => {
      lyricMode = m;
      activeRow = -2; // repaint every row's fill in the new style
      paint(0, false);
      wake();
    };
    api.current.setOffset = (o) => {
      lyricOffset = o;
      wake();
    };
    // Translations change every row's height. Keep each row where it is on
    // screen (FLIP), then let the springs carry the column to its new places.
    api.current.setTranslations = (on) => {
      const before = rowEls.map((el) => el.offsetTop);
      vp.toggleAttribute("data-trans", on);
      tops = rowEls.map((el) => el.offsetTop);
      rowEls.forEach((_, i) => (pos[i] += before[i] - tops[i]));
      activeRow = -2;
      paint(0, false);
      wake();
    };

    // Scrubbing: the lyrics follow the thumb directly.
    const seekFromPointer = (x: number) => {
      const r = bar.getBoundingClientRect();
      seek(((x - r.left) / r.width) * duration);
    };
    const onDown = (e: PointerEvent) => {
      scrubbing = true;
      try {
        bar.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic pointers can't be captured */
      }
      root.toggleAttribute("data-scrubbing", true);
      seekFromPointer(e.clientX);
    };
    const onMove = (e: PointerEvent) => scrubbing && seekFromPointer(e.clientX);
    const onUp = () => {
      scrubbing = false;
      root.toggleAttribute("data-scrubbing", false);
    };
    const onKey = (e: KeyboardEvent) => {
      const step = e.key === "ArrowRight" || e.key === "ArrowUp" ? 5 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -5 : 0;
      if (step) {
        e.preventDefault();
        seek(time + step);
      } else if (e.key === "Home") seek(0);
      else if (e.key === "End") seek(duration - 1);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        if (inView && !api.current.userPaused && !reduced) setPlay(true);
        if (!inView && isPlaying) {
          isPlaying = false;
          setPlaying(false);
        }
      },
      { threshold: 0.45 },
    );
    const onResize = () => {
      tops = rowEls.map((el) => el.offsetTop);
      paint(0, true);
    };

    paint(0, true);
    io.observe(root);
    bar.addEventListener("pointerdown", onDown);
    bar.addEventListener("pointermove", onMove);
    bar.addEventListener("pointerup", onUp);
    bar.addEventListener("pointercancel", onUp);
    bar.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    document.fonts?.ready.then(onResize);
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      bar.removeEventListener("pointerdown", onDown);
      bar.removeEventListener("pointermove", onMove);
      bar.removeEventListener("pointerup", onUp);
      bar.removeEventListener("pointercancel", onUp);
      bar.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [lines, rows, duration]);

  useEffect(() => api.current.setMode(mode), [mode]);
  useEffect(() => api.current.setOffset(offset), [offset]);
  const firstTrans = useRef(true);
  useEffect(() => {
    if (firstTrans.current) {
      firstTrans.current = false;
      return;
    }
    api.current.setTranslations(showTrans);
  }, [showTrans]);

  // ---- Word-by-word generation: one capsule, three stages, then the result ----
  const capsule = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (gen !== "running") return;
    const el = capsule.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now();
    let frame = 0;
    const run = (now: number) => {
      const elapsed = reduced ? GEN_TOTAL : now - t0;
      const p = clamp(elapsed / GEN_TOTAL);
      el?.style.setProperty("--gen", p.toFixed(4));
      let acc = 0;
      let s = 0;
      for (let i = 0; i < GEN_STAGES.length; i++) {
        acc += GEN_STAGES[i];
        if (elapsed < acc) {
          s = i;
          break;
        }
        s = i;
      }
      setStage(s);
      if (p < 1) frame = requestAnimationFrame(run);
      else {
        setMode("word"); // adopted in place: same column, new sweep
        setGen("done");
      }
    };
    frame = requestAnimationFrame(run);
    return () => cancelAnimationFrame(frame);
  }, [gen]);
  useEffect(() => {
    if (gen !== "done") return;
    const id = window.setTimeout(() => setGen("ready"), 1600);
    return () => window.clearTimeout(id);
  }, [gen]);

  // The capsule is one object whose width follows its content.
  const faces = useRef<Record<Gen, HTMLSpanElement | null>>({ idle: null, running: null, done: null, ready: null });
  useLayoutEffect(() => {
    const face = faces.current[gen];
    if (face && capsule.current) capsule.current.style.width = `${face.scrollWidth}px`;
  }, [gen, stage, locale]);

  // Hold − / + to keep nudging, like the app's timing capsule.
  const hold = useRef(0);
  const nudge = (dir: number) => setOffset((o) => Math.round(clamp(o + dir * 0.1, -10, 10) * 10) / 10);
  const startHold = (dir: number) => {
    nudge(dir);
    window.clearInterval(hold.current);
    const begin = performance.now();
    hold.current = window.setInterval(() => {
      if (performance.now() - begin > 380) nudge(dir);
    }, 70);
  };
  const stopHold = () => window.clearInterval(hold.current);
  useEffect(() => () => window.clearInterval(hold.current), []);

  const toggle = () => {
    api.current.userPaused = playing;
    api.current.setPlaying(!playing);
  };
  const stages = t.raw("steps") as string[];
  const offsetLabel = `${offset > 0 ? "+" : offset < 0 ? "−" : "±"}${Math.abs(offset).toFixed(1)} s`;

  return (
    <section ref={section} className="live" aria-labelledby="live-title">
      <div className="live-glow" aria-hidden>
        <span /><span /><span />
      </div>
      <div className="container-page live-grid">
        <div className="live-side">
          <Reveal variant="fade">
            <span className="section-kicker">{t("kicker")}</span>
          </Reveal>
          <Reveal variant="clip" delay={60}>
            <h2 id="live-title" className="live-title">{t("title")}</h2>
          </Reveal>

          <Reveal variant="lift" delay={160} className="live-player">
            <svg className="live-cover" viewBox="0 0 120 120" aria-hidden>
              <rect width="120" height="120" fill="#33403f" />
              <circle cx="62" cy="46" r="24" fill="#cd825f" />
              <path d="M0 70 C30 60 50 78 80 66 S110 52 120 56 V120 H0Z" fill="#273130" />
              <path d="M0 82 C28 74 56 90 86 80 S112 70 120 74 V120 H0Z" fill="#1e2625" />
              <path d="M0 96 C34 88 60 100 92 94 S114 88 120 90 V120 H0Z" fill="#141a19" />
              <path d="M0 108 C40 102 76 112 120 104 V120 H0Z" fill="#0a0d0d" />
            </svg>
            <div className="live-meta">
              <p className="live-song">{t("song")}</p>
              <p className="live-artist">{t("artist")}</p>
            </div>
            <button type="button" className="live-play" onClick={toggle} aria-label={playing ? t("pause") : t("play")}>
              <span className="glyph-swap" data-hidden={playing}><Play className="size-5" fill="currentColor" /></span>
              <span className="glyph-swap" data-hidden={!playing}><Pause className="size-5" fill="currentColor" /></span>
            </button>
            <div className="live-scrub">
              <div
                ref={track}
                className="live-track"
                role="slider"
                tabIndex={0}
                aria-label={t("seek")}
                aria-valuemin={0}
                aria-valuemax={Math.floor(duration)}
              >
                <span className="live-track-fill" />
                <span className="live-track-thumb" />
              </div>
              <div className="live-times">
                <span className="live-elapsed">0:00</span>
                <span className="live-remaining">-0:00</span>
              </div>
            </div>
          </Reveal>

          <Reveal variant="fade" delay={240} className="live-tools">
            <div ref={capsule} className="live-gen" data-state={gen} aria-live="polite">
              <span ref={(n) => { faces.current.idle = n; }} className="live-gen-face" data-face="idle" aria-hidden={gen !== "idle"}>
                <button type="button" className="live-gen-start" onClick={() => setGen("running")} disabled={gen !== "idle"} tabIndex={gen === "idle" ? 0 : -1}>
                  <Sparkles className="size-4" />
                  {t("generate")}
                </button>
              </span>
              <span ref={(n) => { faces.current.running = n; }} className="live-gen-face" data-face="running" aria-hidden={gen !== "running"}>
                <svg className="live-gen-ring" viewBox="0 0 20 20" aria-hidden>
                  <circle cx="10" cy="10" r="8" pathLength={1} />
                  <circle cx="10" cy="10" r="8" pathLength={1} className="live-gen-ring-fill" />
                </svg>
                <span key={stage} className="live-gen-stage">{stages[stage]}</span>
              </span>
              <span ref={(n) => { faces.current.done = n; }} className="live-gen-face" data-face="done" aria-hidden={gen !== "done"}>
                <Check className="size-4" />
                {t("generated", { count: lines.length })}
              </span>
              <span ref={(n) => { faces.current.ready = n; }} className="live-gen-face" data-face="ready" aria-hidden={gen !== "ready"}>
                <span className="live-seg" role="radiogroup" aria-label={t("modeLabel")} data-mode={mode}>
                  <span className="live-seg-thumb" aria-hidden />
                  <button type="button" role="radio" aria-checked={mode === "line"} tabIndex={gen === "ready" ? 0 : -1} onClick={() => setMode("line")}>{t("modeLine")}</button>
                  <button type="button" role="radio" aria-checked={mode === "word"} tabIndex={gen === "ready" ? 0 : -1} onClick={() => setMode("word")}>{t("modeWord")}</button>
                </span>
              </span>
            </div>

            <button type="button" className="live-chip" aria-pressed={showTrans} onClick={() => setShowTrans((v) => !v)}>
              <Languages className="size-4" />
              {t("translation")}
            </button>

            <div className="live-timing" role="group" aria-label={t("timing")}>
              <button type="button" aria-label={t("earlier")} onPointerDown={() => startHold(-1)} onPointerUp={stopHold} onPointerLeave={stopHold} onPointerCancel={stopHold} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), nudge(-1))}>
                <Minus className="size-3.5" />
              </button>
              <button type="button" className="live-timing-value" aria-label={`${t("resetTiming")} (${offsetLabel})`} onClick={() => setOffset(0)} data-zero={offset === 0 ? "" : undefined}>
                <span className="live-timing-label">{t("timing")}</span>
                <span key={offsetLabel} className="live-timing-num">{offsetLabel}</span>
              </button>
              <button type="button" aria-label={t("later")} onPointerDown={() => startHold(1)} onPointerUp={stopHold} onPointerLeave={stopHold} onPointerCancel={stopHold} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), nudge(1))}>
                <Plus className="size-3.5" />
              </button>
            </div>
          </Reveal>
        </div>

        <div ref={viewport} className="live-viewport" data-mode={mode}>
          <div className="live-column">
            {rows.map((row, i) =>
              row.kind === "line" ? (
                <button
                  key={`l${row.line}`}
                  type="button"
                  className="live-row live-line"
                  onClick={() => api.current.seek(row.start + offset)}
                >
                  <span className="live-words">
                    {lines[row.line].words.map((w, k) => (
                      <span key={k} className="live-word">{w.text}</span>
                    ))}
                  </span>
                  {lines[row.line].translation && <span className="live-trans">{lines[row.line].translation}</span>}
                </button>
              ) : (
                <div key={`g${i}`} className="live-row live-interlude" aria-hidden>
                  <span className="live-dot" /><span className="live-dot" /><span className="live-dot" />
                </div>
              ),
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
