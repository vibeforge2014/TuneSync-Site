"use client";

import Phrases from "../site/Phrases";
import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Pause, Play, Volume2, VolumeX, X } from "lucide-react";
import Reveal from "./Reveal";
import { asset } from "../../lib/assets";
import { prefersReducedMotion, spring, stepSpring } from "../../lib/spring";

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const SECONDS = 49;

/**
 * The film, 49 seconds, cut separately in Chinese and English. Inline it plays
 * silently, and scrolling it into view brings it forward. Pressing play doesn't
 * open a separate player (on phones it only swaps the light silent preview for
 * the full film): the same frame lifts out of the page and grows to fill
 * the screen with sound, and closing — button, Esc, backdrop, or dragging it down — drops it back
 * into its slot. Dragging follows the finger; letting go decides by distance
 * and speed whether it closes or springs back.
 */
export default function Showreel() {
  const t = useTranslations("home.reel");
  const locale = useLocale();
  const film = locale.startsWith("zh") ? "film-zh-CN" : "film-en";
  const slot = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const closer = useRef<HTMLButtonElement>(null);
  // Unknown until mounted, so a phone never starts on the landscape file.
  const [vertical, setVertical] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const api = useRef({ open: () => {}, close: () => {} });

  // Phones held upright get the portrait cut, so it fills the screen when opened.
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 700px) and (orientation: portrait)");
    const sync = () => setVertical(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const name = `${film}${vertical ? "-vertical" : ""}`;

  useEffect(() => {
    const sl = slot.current;
    const fr = frame.current;
    const v = video.current;
    const bd = backdrop.current;
    if (!sl || !fr || !v || !bd) return;
    const reduced = prefersReducedMotion();
    // On a metered connection the film waits to be asked for.
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    const autoplay = !reduced && !saveData;
    const progress = fr.querySelector<HTMLElement>(".reel-progress")!;
    const elapsed = fr.querySelector<HTMLElement>(".reel-elapsed")!;

    const o = spring(0); // 0 = in its slot, 1 = filling the screen
    const dy = spring(0); // drag-to-dismiss offset
    const lift = spring(0.92); // scroll-linked approach while inline
    let isOpen = false;
    let inView = false;
    let frameId = 0;
    let last = 0;
    let target = { tx: 0, ty: 0, s: 1 };
    let drag: { id: number; y0: number; samples: [number, number][]; moved: boolean } | null = null;

    const measure = () => {
      const r = sl.getBoundingClientRect();
      const maxW = window.innerWidth - (window.innerWidth < 700 ? 0 : 64);
      const maxH = window.innerHeight - (window.innerWidth < 700 ? 0 : 64);
      const s = Math.min(maxW / r.width, maxH / r.height);
      target = {
        s,
        tx: window.innerWidth / 2 - (r.left + r.width / 2),
        ty: window.innerHeight / 2 - (r.top + r.height / 2),
      };
      if (!isOpen) {
        // Inline: the frame comes forward as its slot rises toward the middle of the screen.
        const p = clamp(1 - (r.top + r.height / 2 - window.innerHeight / 2) / window.innerHeight);
        lift.target = 0.9 + 0.1 * clamp(p * 1.25);
      }
    };

    const paint = () => {
      const k = o.x;
      const pull = Math.max(0, dy.x);
      const shrink = 1 - clamp(pull / window.innerHeight) * 0.35;
      const s = lerp(lift.x, target.s, k) * (isOpen || drag ? shrink : 1);
      const tx = target.tx * k;
      const ty = target.ty * k + dy.x;
      fr.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
      // Keep the visible corner radius steady while the frame scales.
      fr.style.borderRadius = `${(lerp(22, window.innerWidth < 700 ? 0 : 16, k) / s).toFixed(2)}px`;
      bd.style.opacity = clamp(k * (1 - clamp(pull / (window.innerHeight * 0.6)))).toFixed(3);
      bd.style.visibility = k > 0.001 ? "visible" : "hidden";
      fr.toggleAttribute("data-raised", k > 0.001);
    };

    const tick = (now: number) => {
      frameId = 0;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      for (const sp of [o, lift, ...(drag ? [] : [dy])]) {
        if (reduced) {
          sp.x = sp.target;
          sp.v = 0;
        } else stepSpring(sp, 240, 0.86, dt);
      }
      const moving = [o, dy, lift].some((sp) => Math.abs(sp.target - sp.x) > 0.0005 || Math.abs(sp.v) > 0.005);
      if (!moving && !drag) {
        // Land exactly, so a closed frame is truly back in its slot.
        for (const sp of [o, dy, lift]) {
          sp.x = sp.target;
          sp.v = 0;
        }
      }
      paint();
      if (moving || drag) frameId = requestAnimationFrame(tick);
      else if (!isOpen) fr.style.zIndex = "";
    };
    const wake = () => {
      if (!frameId) {
        last = performance.now();
        frameId = requestAnimationFrame(tick);
      }
    };

    const doOpen = () => {
      if (isOpen) return;
      isOpen = true;
      measure();
      fr.style.zIndex = "1000";
      o.target = 1;
      document.documentElement.style.overflow = "hidden";
      // Phones preview a light silent cut; the full film loads once it's asked for.
      const full = v.dataset.full;
      if (full && !v.src.endsWith(full)) v.src = full;
      v.currentTime = 0;
      v.muted = false;
      setMuted(false);
      v.play().catch(() => {
        // Autoplay with sound refused: stay open, muted, so it still plays.
        v.muted = true;
        setMuted(true);
        v.play().catch(() => {});
      });
      setOpen(true);
      wake();
      requestAnimationFrame(() => closer.current?.focus({ preventScroll: true }));
    };
    const doClose = () => {
      if (!isOpen) return;
      isOpen = false;
      measure(); // the slot hasn't moved (scroll was locked), but the window may have
      o.target = 0;
      dy.target = 0;
      document.documentElement.style.overflow = "";
      v.muted = true;
      setMuted(true);
      if (inView && autoplay) v.play().catch(() => {});
      else v.pause();
      setOpen(false);
      wake();
      opener.current?.focus({ preventScroll: true });
    };
    api.current.open = doOpen;
    api.current.close = doClose;

    // ---- Drag down to dismiss: 1:1 while held, distance and speed decide ----
    const onDown = (e: PointerEvent) => {
      if (!isOpen || (e.target as Element).closest("button, .reel-scrub")) return;
      drag = { id: e.pointerId, y0: e.clientY - dy.x, samples: [[performance.now(), e.clientY]], moved: false };
      try {
        fr.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic pointers can't be captured */
      }
      wake();
    };
    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const y = e.clientY - drag.y0;
      // Upward pulls resist; downward ones follow the finger.
      dy.x = y < 0 ? -Math.sqrt(-y) * 3 : y;
      if (Math.abs(y) > 6) drag.moved = true;
      const now = performance.now();
      drag.samples.push([now, e.clientY]);
      while (drag.samples.length > 2 && now - drag.samples[0][0] > 100) drag.samples.shift();
    };
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const [[t0, y0]] = drag.samples;
      const [t1, y1] = drag.samples[drag.samples.length - 1];
      const vy = t1 > t0 ? ((y1 - y0) / (t1 - t0)) * 1000 : 0;
      const moved = drag.moved;
      drag = null;
      dy.v = vy;
      if (dy.x > 120 || vy > 650 || dy.x > window.innerHeight * 0.3) doClose();
      else {
        dy.target = 0;
        if (!moved) {
          // A tap: play or pause.
          if (v.paused) v.play().catch(() => {});
          else v.pause();
        }
        wake();
      }
    };

    // ---- Scrubbing ----
    const scrub = fr.querySelector<HTMLElement>(".reel-scrub")!;
    let scrubbing = false;
    const seekTo = (x: number) => {
      const r = scrub.getBoundingClientRect();
      if (v.duration) v.currentTime = clamp((x - r.left) / r.width) * v.duration;
    };
    const onScrubDown = (e: PointerEvent) => {
      scrubbing = true;
      try {
        scrub.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic pointers can't be captured */
      }
      seekTo(e.clientX);
    };
    const onScrubMove = (e: PointerEvent) => scrubbing && seekTo(e.clientX);
    const onScrubUp = () => (scrubbing = false);
    const onScrubKey = (e: KeyboardEvent) => {
      const step = e.key === "ArrowRight" ? 5 : e.key === "ArrowLeft" ? -5 : 0;
      if (!step) return;
      e.preventDefault();
      v.currentTime = clamp(v.currentTime + step, 0, v.duration || 0);
    };
    const onTime = () => {
      const d = v.duration || SECONDS;
      progress.style.setProperty("--p", (v.currentTime / d).toFixed(4));
      scrub.setAttribute("aria-valuenow", String(Math.floor(v.currentTime)));
      scrub.setAttribute("aria-valuetext", fmt(v.currentTime));
      elapsed.textContent = `${fmt(v.currentTime)} / ${fmt(d)}`;
    };
    const onPlayState = () => setPaused(v.paused);
    const onEnded = () => doClose();

    const onKey = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === "Escape") doClose();
      else if (e.key === "Tab") {
        // Keep focus on the open player's own controls.
        const items = Array.from(fr.querySelectorAll<HTMLElement>("[data-reel-control]"));
        const i = items.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();
        items[(i + (e.shiftKey ? -1 : 1) + items.length) % items.length]?.focus();
      } else if (e.key === " " && !(e.target as Element).closest("button")) {
        e.preventDefault();
        if (v.paused) v.play().catch(() => {});
        else v.pause();
      }
    };
    const onScroll = () => {
      if (isOpen) return;
      measure();
      wake();
    };
    const onResize = () => {
      measure();
      paint();
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        if (isOpen) return;
        if (inView && autoplay) v.play().catch(() => {});
        else v.pause();
      },
      { threshold: 0.35 },
    );

    measure();
    lift.x = lift.target;
    paint();
    io.observe(sl);
    fr.addEventListener("pointerdown", onDown);
    fr.addEventListener("pointermove", onMove);
    fr.addEventListener("pointerup", onUp);
    fr.addEventListener("pointercancel", onUp);
    scrub.addEventListener("pointerdown", onScrubDown);
    scrub.addEventListener("pointermove", onScrubMove);
    scrub.addEventListener("pointerup", onScrubUp);
    scrub.addEventListener("pointercancel", onScrubUp);
    scrub.addEventListener("keydown", onScrubKey);
    bd.addEventListener("click", doClose);
    v.addEventListener("timeupdate", onTime);
    v.addEventListener("play", onPlayState);
    v.addEventListener("pause", onPlayState);
    v.addEventListener("ended", onEnded);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frameId);
      io.disconnect();
      fr.removeEventListener("pointerdown", onDown);
      fr.removeEventListener("pointermove", onMove);
      fr.removeEventListener("pointerup", onUp);
      fr.removeEventListener("pointercancel", onUp);
      scrub.removeEventListener("pointerdown", onScrubDown);
      scrub.removeEventListener("pointermove", onScrubMove);
      scrub.removeEventListener("pointerup", onScrubUp);
      scrub.removeEventListener("pointercancel", onScrubUp);
      scrub.removeEventListener("keydown", onScrubKey);
      bd.removeEventListener("click", doClose);
      v.removeEventListener("timeupdate", onTime);
      v.removeEventListener("play", onPlayState);
      v.removeEventListener("pause", onPlayState);
      v.removeEventListener("ended", onEnded);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      document.documentElement.style.overflow = "";
    };
  }, [name]);

  const togglePlay = () => {
    const v = video.current;
    if (v) v.paused ? v.play().catch(() => {}) : v.pause();
  };
  const toggleMute = () => {
    const v = video.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  };
  return (
    <section className="reel" aria-labelledby="reel-title">
      <div className="container-page">
        <div className="reel-head">
          <Reveal variant="fade">
            <span className="section-kicker">{t("kicker")}</span>
          </Reveal>
          <Reveal variant="clip" delay={60}>
            <h2 id="reel-title" className="reel-title"><Phrases>{t("title")}</Phrases></h2>
          </Reveal>
        </div>

        <div ref={slot} className="reel-slot" data-vertical={vertical ? "" : undefined} data-pending={vertical === null ? "" : undefined}>
          <div
            ref={frame}
            className="reel-frame"
            data-open={open ? "" : undefined}
            role={open ? "dialog" : undefined}
            aria-modal={open ? true : undefined}
            aria-label={open ? t("label") : undefined}
          >
            <video
              key={name}
              ref={video}
              className="reel-video"
              src={vertical === null ? undefined : asset(`/video/${name}${vertical ? "-preview" : ""}.mp4`)}
              data-full={vertical ? asset(`/video/${name}.mp4`) : undefined}
              poster={vertical === null ? undefined : asset(`/video/${name}.jpg`)}
              muted
              loop={!open}
              playsInline
              preload="none"
              aria-label={t("label")}
            />
            <button ref={opener} type="button" className="reel-open" onClick={() => api.current.open()} tabIndex={open ? -1 : 0} aria-hidden={open}>
              <span className="reel-open-icon"><Play className="size-5" fill="currentColor" /></span>
              {t("play")}
            </button>
            <div className="reel-chrome" aria-hidden={!open}>
              <button ref={closer} type="button" data-reel-control className="reel-btn reel-close" aria-label={t("close")} onClick={() => api.current.close()} tabIndex={open ? 0 : -1}>
                <X className="size-5" />
              </button>
              <div className="reel-bar">
                <button type="button" data-reel-control className="reel-btn" aria-label={paused ? t("resume") : t("pause")} tabIndex={open ? 0 : -1} onClick={togglePlay}>
                  {paused ? <Play className="size-4" fill="currentColor" /> : <Pause className="size-4" fill="currentColor" />}
                </button>
                <div className="reel-scrub" data-reel-control role="slider" tabIndex={open ? 0 : -1} aria-label={t("seek")} aria-valuemin={0} aria-valuemax={SECONDS}>
                  <span className="reel-progress" />
                </div>
                <span className="reel-elapsed">{`0:00 / ${fmt(SECONDS)}`}</span>
                <button
                  type="button"
                  data-reel-control
                  className="reel-btn"
                  aria-label={muted ? t("unmute") : t("mute")}
                  tabIndex={open ? 0 : -1}
                  onClick={toggleMute}
                >
                  {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div ref={backdrop} className="reel-backdrop" aria-hidden />
    </section>
  );
}
