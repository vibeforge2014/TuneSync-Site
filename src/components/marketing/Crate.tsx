"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Pause, Play, X } from "lucide-react";
import CoverArt, { type Motif } from "./CoverArt";
import Reveal from "./Reveal";

const SHELF: { motif: Motif; year: number; accent: string; durations: string[] }[] = [
  { motif: "sun", year: 2024, accent: "#d9805c", durations: ["3:42", "4:05", "3:18", "4:31"] },
  { motif: "waves", year: 2019, accent: "#8fd3dc", durations: ["4:12", "3:36", "2:58", "5:04"] },
  { motif: "rings", year: 2021, accent: "#b4a6f0", durations: ["3:27", "4:19", "3:51", "4:44"] },
  { motif: "stripes", year: 2018, accent: "#d9ed83", durations: ["2:49", "3:11", "3:33", "3:02"] },
  { motif: "number", year: 2016, accent: "#efe9dc", durations: ["3:58", "4:26", "3:40", "5:12"] },
  { motif: "dots", year: 2022, accent: "#e7e3d6", durations: ["3:05", "4:48", "3:22", "4:01"] },
  { motif: "blocks", year: 2015, accent: "#f0643c", durations: ["4:33", "3:14", "2:47", "3:56"] },
  { motif: "vinyl", year: 2026, accent: "#e8875e", durations: ["18:20", "17:45", "1:12", "2:30"] },
];

type Spring = { x: number; v: number; target: number };
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Past an edge the shelf gives, but less and less — like pulling against a spring. */
const rubber = (over: number) => 1 - 1 / (1 + over * 0.45);

/** Semi-implicit Euler in small sub-steps, so a stiff spring stays stable on slow frames. */
function step(s: Spring, k: number, zeta: number, dt: number) {
  const c = 2 * Math.sqrt(k) * zeta;
  for (let t = dt; t > 0; t -= 1 / 240) {
    const h = Math.min(t, 1 / 240);
    s.v += (k * (s.target - s.x) - c * s.v) * h;
    s.x += s.v * h;
  }
}
const settled = (s: Spring) => Math.abs(s.target - s.x) < 0.0005 && Math.abs(s.v) < 0.0005;

/**
 * The Library's cover flow, working. Drag or swipe and the covers follow the
 * hand one-to-one; let go and momentum carries them to the nearest album on a
 * spring. Opening an album is not a new page: the same sleeve lifts out of the
 * row into place while its record slides out, and closing puts it back exactly
 * where it was — or drag the open sleeve back toward the row and it follows.
 */
export default function Crate() {
  const t = useTranslations("home.crate");
  const f = useTranslations("features.library");
  const albums = t.raw("albums") as { title: string; artist: string; tracks: string[] }[];
  const n = albums.length;
  const start = 3;

  const stage = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(start);
  const [open, setOpen] = useState<number | null>(null);
  const [playing, setPlaying] = useState(-1);
  const api = useRef({ go: (_i: number) => {}, show: () => {}, hide: () => {} });

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const items = Array.from(el.querySelectorAll<HTMLElement>(".crate-item"));
    const slot = el.querySelector<HTMLElement>(".crate-slot")!;
    const detail = el.querySelector<HTMLElement>(".crate-detail")!;

    // ---- Direct manipulation -------------------------------------------------
    type Drag = {
      kind: "flow" | "lift";
      id: number;
      x0: number;
      y0: number;
      from: number;
      lastX: number;
      lastY: number;
      lastT: number;
      vel: number;
      moved: boolean;
    };
    let drag: Drag | null = null;
    let suppressClick = false;

    const flow: Spring = { x: start, v: 0, target: start };
    const lift: Spring = { x: 0, v: 0, target: 0 }; // 0 = in the row, 1 = open
    let openIdx = start;
    let activeIdx = start;
    let frame = 0;
    let last = performance.now();

    // Geometry: cover size, and where the open sleeve sits relative to the stage centre.
    let size = 0;
    let slotDx = 0;
    let slotDy = 0;
    let slotScale = 1;
    const measure = () => {
      const stageRect = el.getBoundingClientRect();
      size = items[0].offsetWidth;
      const s = slot.getBoundingClientRect();
      const home = items[0].offsetTop + size / 2; // the row's centre line, in stage space
      slotDx = s.left + s.width / 2 - (stageRect.left + stageRect.width / 2);
      slotDy = s.top + s.height / 2 - stageRect.top - home;
      slotScale = s.width / size;
    };

    const render = () => {
      const p = lift.x;
      const back = clamp(p);
      items.forEach((node, i) => {
        const d = i - flow.x;
        const a = clamp(d, -1, 1);
        let tx = a * size * 0.8 + (d - a) * size * 0.3;
        let tz = -Math.abs(a) * size * 0.55;
        let ry = -a * 60;
        let sc = 1;
        let op = clamp(4.6 - Math.abs(d));
        if (i === openIdx && p > 0.0001) {
          tx = lerp(tx, slotDx, p);
          tz = lerp(tz, 0, back);
          ry = lerp(ry, 0, back);
          sc = lerp(1, slotScale, p);
          node.style.setProperty("--p", `${p}`);
          node.style.transform = `translate3d(${tx}px, ${slotDy * p}px, ${tz}px) rotateY(${ry}deg) scale(${sc})`;
          node.style.zIndex = "200";
          node.style.opacity = "1";
          node.style.visibility = "visible";
          return;
        }
        // Everything else steps back so the open album reads as "on top".
        tz -= back * size * 0.7;
        op *= 1 - back;
        node.style.setProperty("--p", "0");
        node.style.transform = `translate3d(${tx}px, 0, ${tz}px) rotateY(${ry}deg) scale(${sc})`;
        node.style.zIndex = `${100 - Math.round(Math.abs(d) * 10)}`;
        node.style.opacity = `${op}`;
        node.style.visibility = op < 0.01 ? "hidden" : "visible";
      });
      el.style.setProperty("--lift", `${p}`);
      detail.style.visibility = p < 0.01 ? "hidden" : "visible";
      const now = Math.round(clamp(flow.x, 0, n - 1));
      if (now !== activeIdx) {
        activeIdx = now;
        setActive(now);
      }
    };

    const tick = (now: number) => {
      frame = 0;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (reduced) {
        if (!drag) flow.x = flow.target;
        if (!drag) lift.x = lift.target;
        flow.v = lift.v = 0;
      } else {
        // Slightly under-damped, like iOS paging: a hint of overshoot, then still.
        if (!drag || drag.kind !== "flow") step(flow, 190, 0.84, dt);
        if (!drag || drag.kind !== "lift") step(lift, 230, 0.8, dt);
      }
      render();
      if (drag || !settled(flow) || !settled(lift)) frame = requestAnimationFrame(tick);
      else {
        flow.x = flow.target;
        lift.x = lift.target;
        render();
      }
    };
    const wake = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };

    const go = (i: number) => {
      if (lift.target > 0) return;
      flow.target = clamp(Math.round(i), 0, n - 1);
      wake();
    };
    const show = () => {
      openIdx = Math.round(clamp(flow.target, 0, n - 1));
      flow.target = openIdx;
      measure();
      lift.target = 1;
      setOpen(openIdx);
      wake();
    };
    const hide = () => {
      lift.target = 0;
      setOpen(null);
      setPlaying(-1);
      wake();
    };
    api.current = { go, show, hide };


    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || drag) return;
      const target = e.target as HTMLElement;
      if (target.closest(".crate-detail button, .crate-close")) return;
      const onOpen = lift.target === 1 && target.closest(".crate-item") === items[openIdx];
      if (lift.target === 1 && !onOpen) return;
      suppressClick = false;
      drag = {
        kind: onOpen ? "lift" : "flow",
        id: e.pointerId,
        x0: e.clientX,
        y0: e.clientY,
        from: onOpen ? lift.x : flow.x,
        lastX: e.clientX,
        lastY: e.clientY,
        lastT: performance.now(),
        vel: 0,
        moved: false,
      };
    };
    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x0;
      const dy = e.clientY - drag.y0;
      if (!drag.moved) {
        if (Math.hypot(dx, dy) < 6) return;
        // A mostly vertical swipe on the row is a page scroll, not a flip.
        if (drag.kind === "flow" && Math.abs(dy) > Math.abs(dx)) {
          drag = null;
          return;
        }
        drag.moved = true;
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          // Capture is a nicety (keeps the drag when the pointer leaves the stage); never let it stall the gesture.
        }
        el.dataset.dragging = "";
        flow.v = lift.v = 0;
        wake();
      }
      const now = performance.now();
      const dt = Math.max(1, now - drag.lastT) / 1000;
      if (drag.kind === "flow") {
        const spacing = size * 0.8;
        let x = drag.from - dx / spacing;
        if (x < 0) x = -rubber(-x);
        if (x > n - 1) x = n - 1 + rubber(x - n + 1);
        const v = -(e.clientX - drag.lastX) / spacing / dt;
        drag.vel = drag.vel * 0.5 + v * 0.5;
        flow.x = x;
      } else {
        // Progress is how far the sleeve has travelled back along its own path.
        const len = Math.max(size * 0.6, Math.hypot(slotDx, slotDy));
        const ux = -slotDx / len;
        const uy = -slotDy / len;
        const along = dx * ux + dy * uy;
        let p = drag.from - along / len;
        if (p > 1) p = 1 + rubber(p - 1) * 0.15;
        const stepAlong = (e.clientX - drag.lastX) * ux + (e.clientY - drag.lastY) * uy;
        const v = -stepAlong / len / dt;
        drag.vel = drag.vel * 0.5 + v * 0.5;
        lift.x = Math.max(0, p);
      }
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      drag.lastT = now;
    };
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      delete el.dataset.dragging;
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
      if (!d.moved) return;
      // Swallow the click this release may produce — and only that one. Touch
      // drags often produce none, so the flag must not linger into the next tap.
      suppressClick = true;
      window.setTimeout(() => (suppressClick = false), 0);
      // A hand that paused before lifting carries no momentum.
      const vel = performance.now() - d.lastT > 80 ? 0 : d.vel;
      if (d.kind === "flow") {
        flow.v = vel;
        flow.target = clamp(Math.round(flow.x + vel * 0.22), 0, n - 1);
      } else {
        lift.v = vel;
        const close = vel < -1.2 || (lift.x < 0.6 && vel < 0.8);
        if (close) hide();
        else lift.target = 1;
      }
      wake();
    };
    const onClick = (e: MouseEvent) => {
      if (suppressClick) {
        e.stopPropagation();
        e.preventDefault();
        suppressClick = false;
      }
    };
    // Two-finger horizontal swipes on a trackpad flip covers too.
    let wheelTimer = 0;
    const onWheel = (e: WheelEvent) => {
      if (lift.target > 0 || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      const x = flow.x + e.deltaX / (size * 0.8);
      flow.x = clamp(x, -0.4, n - 0.6);
      flow.target = clamp(Math.round(flow.x), 0, n - 1);
      flow.v = 0;
      window.clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(wake, 0);
      wake();
    };

    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        measure();
        render();
      }
    });
    const onResize = () => {
      measure();
      render();
    };

    measure();
    render();
    io.observe(el);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    el.addEventListener("click", onClick, true);
    el.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(wheelTimer);
      io.disconnect();
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("click", onClick, true);
      el.removeEventListener("wheel", onWheel);
      window.removeEventListener("resize", onResize);
    };
  }, [n]);

  const closeRef = useRef<HTMLButtonElement>(null);
  const openAlbum = useCallback(() => {
    api.current.show();
    // Wait a frame: the detail panel is still inert until React commits.
    requestAnimationFrame(() => closeRef.current?.focus({ preventScroll: true }));
  }, []);
  const closeAlbum = useCallback(() => {
    api.current.hide();
    requestAnimationFrame(() => stage.current?.querySelectorAll<HTMLElement>(".crate-item")[active]?.focus({ preventScroll: true }));
  }, [active]);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeAlbum();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, closeAlbum]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (open !== null) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const next = clamp(active + (e.key === "ArrowLeft" ? -1 : 1), 0, n - 1);
      api.current.go(next);
      stage.current?.querySelectorAll<HTMLElement>(".crate-item")[next]?.focus({ preventScroll: true });
    }
  };

  const shown = open ?? active;
  const album = albums[shown];
  const meta = SHELF[shown];

  return (
    <section className="crate" aria-labelledby="crate-title">
      <div className="container-page crate-head">
        <Reveal variant="fade">
          <span className="section-kicker">{f("title")}</span>
          <h2 id="crate-title" className="crate-title">{f("featureTitle")}</h2>
        </Reveal>
        <Reveal variant="fade" delay={120}>
          <p className="crate-desc">{f("featureDesc")}</p>
        </Reveal>
      </div>

      <div
        ref={stage}
        className="crate-stage"
        role="group"
        aria-roledescription="carousel"
        aria-label={t("label")}
        data-open={open !== null ? "" : undefined}
        onKeyDown={onKeyDown}
      >
        <div className="crate-flow">
          {albums.map((a, i) => (
            <button
              key={a.title}
              type="button"
              className="crate-item"
              aria-label={`${a.title} — ${a.artist}`}
              aria-current={i === active ? "true" : undefined}
              tabIndex={open !== null ? -1 : i === active ? 0 : -1}
              data-playing={open === i && playing >= 0 ? "" : undefined}
              style={{ ["--accent" as string]: SHELF[i].accent }}
              onClick={() => {
                if (open === i) closeAlbum();
                else if (open !== null) return;
                else if (i === active) openAlbum();
                else api.current.go(i);
              }}
            >
              <span className="crate-vinyl" aria-hidden>
                <span className="crate-vinyl-disc" />
              </span>
              <span className="crate-sleeve">
                <CoverArt motif={SHELF[i].motif} />
              </span>
            </button>
          ))}
        </div>

        <div className="crate-detail" inert={open === null} aria-hidden={open === null}>
          <span className="crate-slot" aria-hidden />
          <div className="crate-meta">
            <h3 className="crate-album">{album.title}</h3>
            <p className="crate-artist">
              {album.artist} · {meta.year} · {t("songs", { count: album.tracks.length })}
            </p>
            <button
              type="button"
              className="crate-play"
              onClick={() => setPlaying((p) => (p >= 0 ? -1 : 0))}
            >
              {playing >= 0 ? <Pause className="size-4" fill="currentColor" /> : <Play className="size-4" fill="currentColor" />}
              {playing >= 0 ? t("pause") : t("play")}
            </button>
          </div>
          <ol className="crate-tracks">
            {album.tracks.map((track, i) => (
              <li key={track}>
                <button type="button" aria-current={playing === i ? "true" : undefined} onClick={() => setPlaying(i)}>
                  <span className="crate-track-no">
                    {playing === i ? <span className="crate-eq" aria-hidden><i /><i /><i /></span> : i + 1}
                  </span>
                  <span className="crate-track-title">{track}</span>
                  <span className="crate-track-time">{meta.durations[i]}</span>
                </button>
              </li>
            ))}
          </ol>
          <button ref={closeRef} type="button" className="crate-close" aria-label={t("close")} onClick={closeAlbum}>
            <X className="size-4" />
          </button>
        </div>
      </div>

      <div className="crate-foot" aria-hidden={open !== null}>
        <button type="button" className="crate-arrow" aria-label={t("prev")} disabled={active === 0 || open !== null} onClick={() => api.current.go(active - 1)}>
          <ChevronLeft className="size-4" />
        </button>
        <p className="crate-caption" aria-live="polite">
          <span key={active} className="crate-caption-inner">
            <strong>{albums[active].title}</strong>
            <span>{albums[active].artist}</span>
          </span>
        </p>
        <button type="button" className="crate-arrow" aria-label={t("next")} disabled={active === n - 1 || open !== null} onClick={() => api.current.go(active + 1)}>
          <ChevronRight className="size-4" />
        </button>
      </div>
    </section>
  );
}
