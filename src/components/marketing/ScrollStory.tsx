"use client";

import Phrases from "../site/Phrases";
import { useEffect, useRef } from "react";
import { Server, Music4, ListMusic, Mic, AudioWaveform, PlayCircle, type LucideIcon } from "lucide-react";
import { asset, shotSrcSet } from "../../lib/assets";

const ICONS: Record<string, LucideIcon> = {
  sources: Server,
  player: Music4,
  lyrics: ListMusic,
  karaoke: Mic,
  audioStudio: AudioWaveform,
  takePlayback: PlayCircle,
};

export type StoryChapter = {
  key: string;
  eyebrow: string;
  title: string;
  description: string;
  bullets: string[];
  screenshot: string;
  label: string;
};

/** Share of each chapter's scroll spent holding still before the next one scrubs in. */
const HOLD = 0.45;
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/**
 * Six features told by one phone. The section pins while you scroll; the
 * scroll position — not a timer — drives every change, so the screen moves
 * exactly as far as your finger or wheel does. A critically damped follower
 * smooths wheel steps into motion with weight, and the phone leans slightly
 * into fast scrolls like a real object being pushed.
 */
export default function ScrollStory({ chapters, kicker }: { chapters: StoryChapter[]; kicker: string }) {
  const root = useRef<HTMLElement>(null);
  const n = chapters.length;

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const q = <T extends HTMLElement>(sel: string) => Array.from(el.querySelectorAll<T>(sel));
    const screens = q(".story-screen");
    const copies = q(".story-chapter");
    const tones = q(".story-tone");
    const ticks = q(".story-tick");
    const phone = el.querySelector<HTMLElement>(".story-phone")!;
    const odometer = el.querySelector<HTMLElement>(".story-odometer-reel")!;
    const counter = el.querySelector<HTMLElement>(".story-counter-reel")!;

    let target = 0; // raw scroll progress, 0…n-1
    let current = 0;
    let velocity = 0;
    let frame = 0;
    let last = performance.now();
    let active = -1;

    const stepped = (t: number) => {
      // Hold on each chapter, then scrub linearly into the next.
      const i = Math.floor(t);
      const f = t - i;
      return i + clamp((f - HOLD) / (1 - HOLD));
    };

    const write = (raw: number, s: number, lean: number) => {
      screens.forEach((node, j) => {
        const d = s - j;
        if (d <= -1 || d >= 1.001) {
          node.style.visibility = "hidden";
          return;
        }
        node.style.visibility = "visible";
        if (d < 0) {
          // Incoming: rises from below, in the same direction the page moves.
          node.style.transform = `translate3d(0, ${-d * 100}%, 0)`;
          node.style.setProperty("--dim", "0");
        } else {
          // Outgoing: recedes upward and back, so the new screen reads as "next on the stack".
          node.style.transform = `translate3d(0, ${-d * 22}%, 0) scale(${1 - d * 0.08})`;
          node.style.setProperty("--dim", `${d * 0.55}`);
        }
      });
      copies.forEach((node, j) => {
        const d = s - j;
        node.style.opacity = `${clamp(1 - Math.abs(d) * 2.6)}`;
        node.style.transform = `translate3d(0, ${-d * 3.2}rem, 0)`;
        node.style.visibility = Math.abs(d) < 0.4 ? "visible" : "hidden";
      });
      tones.forEach((node, j) => {
        node.style.opacity = `${clamp(1 - Math.abs(s - j))}`;
      });
      ticks.forEach((node, j) => {
        node.style.setProperty("--fill", `${clamp(raw - j + 0.0001)}`);
      });
      const reel = `translate3d(0, ${(-s / n) * 100}%, 0)`;
      odometer.style.transform = reel;
      counter.style.transform = reel;
      phone.style.setProperty("--lean", `${lean}deg`);

      const now = Math.round(s);
      if (now !== active) {
        active = now;
        copies.forEach((node, j) => node.toggleAttribute("inert", j !== now));
        ticks.forEach((node, j) => node.setAttribute("aria-current", j === now ? "step" : "false"));
      }
    };

    const sticky = el.querySelector<HTMLElement>(".story-sticky")!;
    const measure = () => {
      // Progress runs while the sticky frame is pinned under the header.
      const rect = el.getBoundingClientRect();
      const pinTop = parseFloat(getComputedStyle(sticky).top) || 0;
      const span = rect.height - sticky.offsetHeight;
      target = clamp((pinTop - rect.top) / Math.max(1, span)) * (n - 1);
    };

    const tick = (now: number) => {
      frame = 0;
      const dt = Math.min(48, now - last) / 1000;
      last = now;
      if (reduced) {
        current = target;
        velocity = 0;
      } else {
        // Critically damped spring (ω = 14): no overshoot, ~250ms to settle.
        const w = 14;
        const accel = w * w * (target - current) - 2 * w * velocity;
        velocity += accel * dt;
        current += velocity * dt;
      }
      const lean = reduced ? 0 : clamp(velocity * 2.2, -5, 5);
      write(current, stepped(current), lean);
      if (Math.abs(target - current) > 0.0004 || Math.abs(velocity) > 0.0004) {
        frame = requestAnimationFrame(tick);
      } else {
        current = target;
        velocity = 0;
        write(current, stepped(current), 0);
      }
    };
    const wake = () => {
      measure();
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };

    measure();
    current = target;
    write(current, stepped(current), 0);
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", wake);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", wake);
    };
  }, [n]);

  const jumpTo = (i: number) => {
    const el = root.current;
    if (!el) return;
    const sticky = el.querySelector<HTMLElement>(".story-sticky")!;
    const pinTop = parseFloat(getComputedStyle(sticky).top) || 0;
    const span = el.offsetHeight - sticky.offsetHeight;
    const top = el.getBoundingClientRect().top + window.scrollY - pinTop;
    // Land in the middle of the chapter's hold, where its screen sits still.
    const t = n > 1 ? (i + HOLD / 2) / (n - 1) : 0;
    window.scrollTo({ top: top + clamp(t) * span, behavior: "smooth" });
  };

  const digits = chapters.map((_, i) => String(i + 1).padStart(2, "0"));

  return (
    <section ref={root} className="story" style={{ ["--chapters" as string]: n }} aria-label={kicker}>
      <div className="story-sticky">
        <div className="container-page story-grid">
          <div className="story-copy">
            <div className="story-meta">
              <span className="story-counter" aria-hidden>
                <span className="story-counter-window">
                  <span className="story-counter-reel">{digits.map((d) => <span key={d}>{d}</span>)}</span>
                </span>
                <span>/ {String(n).padStart(2, "0")}</span>
              </span>
              <span className="section-kicker">{kicker}</span>
            </div>

            <div className="story-chapters">
              {chapters.map((c) => {
                const Icon = ICONS[c.key] ?? Music4;
                return (
                  <article key={c.key} className="story-chapter" aria-labelledby={`story-${c.key}`}>
                    <p className="story-eyebrow"><Icon className="size-3.5" />{c.eyebrow}</p>
                    <h2 id={`story-${c.key}`} className="story-title"><Phrases>{c.title}</Phrases></h2>
                    <p className="story-description">{c.description}</p>
                    <ul className="story-bullets">
                      {c.bullets.map((b) => <li key={b}>{b}</li>)}
                    </ul>
                  </article>
                );
              })}
            </div>

            <nav className="story-rail" aria-label={kicker}>
              {chapters.map((c, i) => (
                <button key={c.key} type="button" className="story-tick" onClick={() => jumpTo(i)} aria-label={c.eyebrow}>
                  <span className="story-tick-bar" />
                  <span className="story-tick-label">{c.eyebrow}</span>
                </button>
              ))}
            </nav>
          </div>

          <div className="story-stage">
            {chapters.map((c, i) => <span key={c.key} className={`story-tone tone-${(i + 1) % 4}`} aria-hidden />)}
            <span className="story-odometer" aria-hidden>
              <span className="story-odometer-reel">{digits.map((d) => <span key={d}>{d}</span>)}</span>
            </span>
            <div className="story-phone">
              <div className="story-device">
                <span className="story-island" aria-hidden />
                <div className="story-screens">
                  {chapters.map((c, i) => (
                    <img
                      key={c.key}
                      className="story-screen"
                      src={asset(`/screenshots/${c.screenshot}`)}
                      srcSet={shotSrcSet(c.screenshot)}
                      sizes="(max-width: 1023px) 234px, 304px"
                      alt={c.label}
                      loading={i < 2 ? "eager" : "lazy"}
                      decoding="async"
                      style={{ zIndex: i + 1 }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
