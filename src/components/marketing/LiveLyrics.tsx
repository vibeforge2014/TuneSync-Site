"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Pause, Play } from "lucide-react";
import Reveal from "./Reveal";

const BPM = 84;
const BEAT = 60 / BPM;
const LINE_BEATS = 6;
const INTRO_BEATS = 4;
const OUTRO_BEATS = 4;
/** Share of a line's time spent singing; the rest is breath before the next line. */
const SUNG = 0.78;

type Word = { text: string; start: number; end: number };
type Line = { start: number; end: number; words: Word[] };

const fmt = (s: number) => {
  const v = Math.max(0, Math.floor(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
};

function buildTimeline(lines: string[], cjk: boolean): { lines: Line[]; duration: number } {
  const out: Line[] = lines.map((text, i) => {
    const start = (INTRO_BEATS + i * LINE_BEATS) * BEAT;
    const sung = LINE_BEATS * BEAT * SUNG;
    // CJK lyrics are timed per character, Latin per word (keeping the trailing space).
    const units = cjk ? Array.from(text) : text.split(/(?<=\s)/);
    const weights = units.map((u) => (u.trim() ? Math.max(1, u.trim().length * (cjk ? 1 : 0.35) + (cjk ? 0 : 1)) : 0.3));
    const total = weights.reduce((a, b) => a + b, 0);
    let cursor = start;
    const words = units.map((u, k) => {
      const d = (weights[k] / total) * sung;
      const w = { text: u, start: cursor, end: cursor + d };
      cursor += d;
      return w;
    });
    return { start, end: start + LINE_BEATS * BEAT, words };
  });
  return { lines: out, duration: (INTRO_BEATS + lines.length * LINE_BEATS + OUTRO_BEATS) * BEAT };
}

/**
 * A working miniature of TuneSync's synced lyrics: word-level fill, lines that
 * follow on individual springs (so the column ripples instead of jumping),
 * a background that breathes on the beat, and a scrubber that moves the
 * lyrics exactly as far as you drag. No audio — the clock is the song.
 */
export default function LiveLyrics() {
  const t = useTranslations("home.live");
  const locale = useLocale();
  // t.raw returns a fresh array each render; key the timeline on its content instead.
  const linesKey = JSON.stringify(t.raw("lines"));
  const { lines, duration } = useMemo(
    () => buildTimeline(JSON.parse(linesKey) as string[], locale.startsWith("zh")),
    [linesKey, locale],
  );

  const section = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const api = useRef<{ seek: (t: number) => void; setPlaying: (p: boolean) => void; userPaused: boolean }>({
    seek: () => {},
    setPlaying: () => {},
    userPaused: false,
  });

  useEffect(() => {
    const root = section.current;
    const vp = viewport.current;
    const bar = track.current;
    if (!root || !vp || !bar) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lineEls = Array.from(vp.querySelectorAll<HTMLElement>(".live-line"));
    const wordEls = lineEls.map((l) => Array.from(l.querySelectorAll<HTMLElement>(".live-word")));
    const elapsedEl = root.querySelector<HTMLElement>(".live-elapsed")!;
    const remainEl = root.querySelector<HTMLElement>(".live-remaining")!;

    let time = lines[1].start - 0.6; // open mid-song, a breath before line two
    let isPlaying = false;
    let inView = false;
    let scrubbing = false;
    let frame = 0;
    let last = performance.now();
    let activeLine = -2;
    let shownSecond = -1;
    const pos = lineEls.map(() => 0);
    const vel = lineEls.map(() => 0);

    const lineAt = (tm: number) => {
      let idx = -1;
      for (let i = 0; i < lines.length; i++) if (tm >= lines[i].start - 0.15) idx = i;
      return idx;
    };

    const offsets = () => {
      // Distance from the top of the column to each line, measured from layout.
      return lineEls.map((el) => el.offsetTop);
    };
    let tops = offsets();

    const paint = (dt: number, snap: boolean) => {
      const idx = lineAt(time);
      if (idx !== activeLine) {
        activeLine = idx;
        lineEls.forEach((el, i) => {
          const dist = idx < 0 ? i + 1 : Math.abs(i - idx);
          el.style.setProperty("--dist", `${Math.min(dist, 4)}`);
          el.toggleAttribute("data-active", i === idx);
          el.toggleAttribute("data-past", i < idx);
        });
      }
      // Word fill: only the active line changes continuously.
      wordEls.forEach((words, i) => {
        if (Math.abs(i - idx) > 1 && !snap) return;
        words.forEach((w, k) => {
          const word = lines[i].words[k];
          const p = Math.min(1, Math.max(0, (time - word.start) / (word.end - word.start)));
          w.style.setProperty("--p", p.toFixed(3));
        });
      });

      const anchor = vp.clientHeight * 0.32;
      const focus = Math.max(0, idx);
      const target = anchor - tops[focus];
      lineEls.forEach((el, i) => {
        if (snap || reduced) {
          pos[i] = target;
          vel[i] = 0;
        } else {
          // Lines further from the focus get softer springs, so the column ripples.
          const w = 15 - Math.min(Math.abs(i - focus), 5) * 1.6;
          const zeta = 0.86;
          const a = w * w * (target - pos[i]) - 2 * zeta * w * vel[i];
          vel[i] += a * dt;
          pos[i] += vel[i] * dt;
        }
        el.style.transform = `translate3d(0, ${pos[i].toFixed(2)}px, 0)`;
      });

      // Beat pulse: a sharp attack and exponential release on every beat.
      const phase = ((time % BEAT) + BEAT) % BEAT / BEAT;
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

    const settled = () => vel.every((v) => Math.abs(v) < 0.02) && lineEls.every((_, i) => Math.abs(pos[i] - (vp.clientHeight * 0.32 - tops[Math.max(0, activeLine)])) < 0.3);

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
      time = Math.min(duration - 0.01, Math.max(0, tm));
      wake();
    };
    api.current.seek = seek;
    api.current.setPlaying = setPlay;

    // Scrubbing: the lyrics follow the thumb directly.
    const seekFromPointer = (x: number) => {
      const r = bar.getBoundingClientRect();
      seek(((x - r.left) / r.width) * duration);
    };
    const onDown = (e: PointerEvent) => {
      scrubbing = true;
      bar.setPointerCapture(e.pointerId);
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
      tops = offsets();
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
  }, [lines, duration]);

  const toggle = () => {
    api.current.userPaused = playing;
    api.current.setPlaying(!playing);
  };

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
        </div>

        <div ref={viewport} className="live-viewport">
          <div className="live-column">
            {lines.map((line, i) => (
              <button
                key={i}
                type="button"
                className="live-line"
                onClick={() => api.current.seek(line.start)}
              >
                {line.words.map((w, k) => (
                  <span key={k} className="live-word">{w.text}</span>
                ))}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
