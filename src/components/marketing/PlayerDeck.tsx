"use client";

import Phrases from "../site/Phrases";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Pause, Play, SkipBack, SkipForward } from "lucide-react";
import CoverArt from "./CoverArt";
import Reveal from "./Reveal";
import { SLEEVES, seconds, type Album } from "./albums";
import { prefersReducedMotion, spring, stepSpring } from "../../lib/spring";

const N = 8; // albums in home.crate.albums, both locales
const wrap = (i: number) => ((i % N) + N) % N;
/** Signed distance from the playhead to card i on the loop, in [-N/2, N/2). */
const rel = (i: number, p: number) => {
  const d = (((i - p) % N) + N) % N;
  return d >= N / 2 ? d - N : d;
};
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
/** Past an edge the bar gives, but less and less — like pulling against a spring. */
const rubber = (over: number) => 1 - 1 / (1 + over * 2.2);
const hex = (c: string) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
const mix = (a: string, b: string, t: number) => {
  const [x, y] = [hex(a), hex(b)];
  return `rgb(${x.map((v, k) => Math.round(v + (y[k] - v) * t)).join(",")})`;
};
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/**
 * The player's artwork deck. The whole deck is one position on a spring:
 * dragging moves it 1:1, so the top sleeve lifts and leans with the finger
 * while the ones behind step forward by exactly as much. Letting go projects
 * the release velocity — a flick flies the sleeve off, a slow drag settles
 * back. The backdrop is mixed from the sleeves on either side of that same
 * position, so its colour flows with the hand instead of cutting over.
 */
export default function PlayerDeck() {
  const t = useTranslations("home.deck");
  const c = useTranslations("home.crate");
  const albums = c.raw("albums") as Album[];
  // Read through a ref: t.raw hands back a fresh array on every render.
  const shelf = useRef(albums);
  shelf.current = albums;
  const sleeve = (i: number) => SLEEVES[shelf.current[i].cover];

  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [dir, setDir] = useState(1);
  const [playing, setPlaying] = useState(false);
  const api = useRef({ go: (_d: number) => {}, setPlaying: (_p: boolean) => {}, userPaused: false });

  useEffect(() => {
    const sec = root.current;
    const st = stage.current;
    const tr = bar.current;
    if (!sec || !st || !tr) return;
    const reduced = prefersReducedMotion();
    const cards = Array.from(st.querySelectorAll<HTMLElement>(".deck-card"));
    const elapsedEl = sec.querySelector<HTMLElement>(".deck-elapsed")!;
    const remainEl = sec.querySelector<HTMLElement>(".deck-remaining")!;

    const pos = spring(0);
    const stretch = spring(0); // signed rubber-band overshoot of the progress bar
    let width = st.clientWidth;
    let frame = 0;
    let last = 0;
    let shown = 0;
    let time = 0;
    let isPlaying = false;
    let inView = false;
    let drag: { id: number; x0: number; p0: number; samples: [number, number][] } | null = null;
    let scrub: { id: number } | null = null;

    const length = () => seconds(sleeve(wrap(Math.round(pos.target))).durations[0]);

    const paint = () => {
      const p = pos.x;
      cards.forEach((el, i) => {
        const r = rel(i, p);
        let tx: number, ty: number, rot: number, sc: number, op: number;
        if (r < 0) {
          // Flown cards leave to the left, leaning and rising along an arc.
          const f = -r;
          tx = -f * width * 0.9;
          ty = -Math.sin(Math.min(f, 1) * Math.PI) * 26 + Math.max(0, f - 1) * 40;
          rot = -f * 14;
          sc = 1 - Math.min(f, 1) * 0.04;
          op = clamp((1 - f) * 2.4);
        } else {
          // The stack behind: each card a step back, to the right, a little dimmer.
          tx = r * width * 0.075;
          ty = 0;
          rot = r * 2.2;
          sc = 1 - r * 0.075;
          op = clamp(1 - (r - 2) * 0.9);
        }
        el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
        el.style.opacity = op.toFixed(3);
        el.style.zIndex = String(100 - Math.round(Math.abs(r) * 10));
        el.style.setProperty("--shade", clamp(r * 0.28, 0, 0.7).toFixed(3));
      });

      // Backdrop: mix the palettes of the two sleeves the playhead sits between.
      const a = Math.floor(p);
      const f = p - a;
      const pa = sleeve(wrap(a)).palette;
      const pb = sleeve(wrap(a + 1)).palette;
      pa.forEach((col, k) => sec.style.setProperty(`--deck-c${k + 1}`, mix(col, pb[k], f)));

      const r = Math.round(p);
      if (r !== shown) {
        setDir(r > shown ? 1 : -1);
        shown = r;
        setCurrent(wrap(r));
      }

      const len = length();
      sec.style.setProperty("--deck-progress", (time / len).toFixed(4));
      // The bar stretches toward the side it's pulled past, anchored on the other.
      const s = stretch.x;
      tr.style.setProperty("--stretch", (1 + Math.abs(s) * 0.08).toFixed(4));
      tr.style.transformOrigin = s < 0 ? "100% 50%" : "0% 50%";
      tr.setAttribute("aria-valuenow", String(Math.floor(time)));
      tr.setAttribute("aria-valuemax", String(len));
      tr.setAttribute("aria-valuetext", fmt(time));
      elapsedEl.textContent = fmt(time);
      remainEl.textContent = `-${fmt(len - time)}`;
    };

    const tick = (now: number) => {
      frame = 0;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!drag) {
        if (reduced) {
          pos.x = pos.target;
          pos.v = 0;
        } else stepSpring(pos, 170, 0.82, dt);
      }
      if (!scrub) {
        if (reduced) stretch.x = stretch.target = 0;
        else stepSpring(stretch, 420, 0.42, dt); // under-damped: the bar wobbles back
      }
      if (isPlaying && !scrub && inView) {
        time += dt;
        if (time >= length()) go(1);
      }
      paint();
      const moving = Math.abs(pos.target - pos.x) > 0.0005 || Math.abs(pos.v) > 0.005 || Math.abs(stretch.x) > 0.001 || Math.abs(stretch.v) > 0.01;
      if (moving || drag || scrub || (isPlaying && inView)) frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };

    const go = (d: number) => {
      pos.target = Math.round(pos.target) + d;
      time = 0;
      wake();
    };
    const setPlay = (p: boolean) => {
      isPlaying = p;
      setPlaying(p);
      wake();
    };
    api.current.go = go;
    api.current.setPlaying = setPlay;

    // ---- Deck drag: 1:1 while held, velocity decides on release ----
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || drag) return;
      drag = { id: e.pointerId, x0: e.clientX, p0: pos.x, samples: [[performance.now(), e.clientX]] };
      pos.v = 0;
      try {
        st.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic pointers can't be captured */
      }
      st.toggleAttribute("data-dragging", true);
      wake();
    };
    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      pos.x = drag.p0 - (e.clientX - drag.x0) / width;
      const now = performance.now();
      drag.samples.push([now, e.clientX]);
      while (drag.samples.length > 2 && now - drag.samples[0][0] > 100) drag.samples.shift();
    };
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const [[t0, x0]] = drag.samples;
      const [t1, x1] = drag.samples[drag.samples.length - 1];
      const vx = t1 > t0 ? ((x1 - x0) / (t1 - t0)) * 1000 : 0; // px/s
      pos.v = -vx / width; // carry the hand's speed into the spring
      const projected = pos.x + pos.v * 0.22;
      const target = Math.round(clamp(projected, Math.round(drag.p0) - 1, Math.round(drag.p0) + 1));
      if (target !== Math.round(pos.target)) time = 0;
      pos.target = target;
      drag = null;
      st.toggleAttribute("data-dragging", false);
      wake();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else return;
      e.preventDefault();
    };

    // ---- Progress: follows the thumb; past the ends the bar gives elastically ----
    const scrubTo = (x: number) => {
      const r = tr.getBoundingClientRect();
      const f = (x - r.left) / r.width;
      time = clamp(f) * length();
      stretch.x = stretch.target = f < 0 ? -rubber(-f) : f > 1 ? rubber(f - 1) : 0;
    };
    const onBarDown = (e: PointerEvent) => {
      scrub = { id: e.pointerId };
      try {
        tr.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic pointers can't be captured */
      }
      sec.toggleAttribute("data-scrubbing", true);
      scrubTo(e.clientX);
      wake();
    };
    const onBarMove = (e: PointerEvent) => scrub && e.pointerId === scrub.id && scrubTo(e.clientX);
    const onBarUp = () => {
      if (!scrub) return;
      scrub = null;
      stretch.target = 0; // spring home from wherever it was pulled to
      sec.toggleAttribute("data-scrubbing", false);
      wake();
    };
    const onBarKey = (e: KeyboardEvent) => {
      const step = e.key === "ArrowRight" ? 5 : e.key === "ArrowLeft" ? -5 : 0;
      if (!step) return;
      e.preventDefault();
      time = clamp(time + step, 0, length() - 0.5);
      wake();
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        if (inView && !api.current.userPaused && !reduced) setPlay(true);
        if (!inView && isPlaying) {
          isPlaying = false;
          setPlaying(false);
        }
        wake();
      },
      { threshold: 0.4 },
    );
    const ro = new ResizeObserver(() => {
      width = st.clientWidth;
      paint();
    });

    paint();
    io.observe(sec);
    ro.observe(st);
    st.addEventListener("pointerdown", onDown);
    st.addEventListener("pointermove", onMove);
    st.addEventListener("pointerup", onUp);
    st.addEventListener("pointercancel", onUp);
    st.addEventListener("keydown", onKey);
    tr.addEventListener("pointerdown", onBarDown);
    tr.addEventListener("pointermove", onBarMove);
    tr.addEventListener("pointerup", onBarUp);
    tr.addEventListener("pointercancel", onBarUp);
    tr.addEventListener("keydown", onBarKey);
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      ro.disconnect();
      st.removeEventListener("pointerdown", onDown);
      st.removeEventListener("pointermove", onMove);
      st.removeEventListener("pointerup", onUp);
      st.removeEventListener("pointercancel", onUp);
      st.removeEventListener("keydown", onKey);
      tr.removeEventListener("pointerdown", onBarDown);
      tr.removeEventListener("pointermove", onBarMove);
      tr.removeEventListener("pointerup", onBarUp);
      tr.removeEventListener("pointercancel", onBarUp);
      tr.removeEventListener("keydown", onBarKey);
    };
  }, []);

  const album = albums[current];
  const toggle = () => {
    api.current.userPaused = playing;
    api.current.setPlaying(!playing);
  };

  return (
    <section ref={root} className="deck" aria-labelledby="deck-title">
      <div className="deck-flow" aria-hidden>
        <span /><span /><span />
      </div>
      <div className="container-page deck-grid">
        <div className="deck-copy">
          <Reveal variant="fade">
            <span className="section-kicker">{t("kicker")}</span>
          </Reveal>
          <Reveal variant="clip" delay={60}>
            <h2 id="deck-title" className="deck-title"><Phrases>{t("title")}</Phrases></h2>
          </Reveal>
        </div>

        <div className="deck-player">
          <div
            ref={stage}
            className="deck-stage"
            role="group"
            aria-roledescription="carousel"
            aria-label={t("label")}
            tabIndex={0}
          >
            {albums.map((a, i) => (
              <div
                key={a.cover}
                className="deck-card"
                role="group"
                aria-roledescription="slide"
                aria-label={`${a.title} · ${a.artist}`}
                aria-hidden={i !== current}
              >
                <CoverArt cover={a.cover} sizes="(max-width: 900px) 350px, 480px" />
              </div>
            ))}
          </div>

          <div className="deck-meta" aria-live="polite">
            <div key={current} className="deck-meta-swap" style={{ ["--dir" as string]: dir }}>
              <p className="deck-song">{album.tracks[0]}</p>
              <p className="deck-artist">{album.artist} — {album.title}</p>
            </div>
          </div>

          <div className="deck-scrub">
            <div ref={bar} className="deck-track" role="slider" tabIndex={0} aria-label={t("seek")} aria-valuemin={0}>
              <span className="deck-track-fill" />
            </div>
            <div className="deck-times">
              <span className="deck-elapsed">0:00</span>
              <span className="deck-remaining">-0:00</span>
            </div>
          </div>

          <div className="deck-controls">
            <button type="button" className="deck-btn" aria-label={t("prev")} onClick={() => api.current.go(-1)}>
              <SkipBack className="size-6" fill="currentColor" />
            </button>
            <button type="button" className="deck-btn is-play" aria-label={playing ? t("pause") : t("play")} onClick={toggle}>
              <span className="glyph-swap" data-hidden={playing}><Play className="size-8" fill="currentColor" /></span>
              <span className="glyph-swap" data-hidden={!playing}><Pause className="size-8" fill="currentColor" /></span>
            </button>
            <button type="button" className="deck-btn" aria-label={t("next")} onClick={() => api.current.go(1)}>
              <SkipForward className="size-6" fill="currentColor" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
