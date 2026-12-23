"use client";

import Phrases from "../site/Phrases";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { RotateCcw, Sparkles } from "lucide-react";
import Reveal from "./Reveal";
import { prefersReducedMotion } from "../../lib/spring";

type Mode = "word" | "line";
type Phase = "idle" | "separating" | "hearing" | "aligning" | "done";
type Word = { text: string; start: number; end: number };
type Line = { start: number; end: number; words: Word[] };

const LINES = 4;
const LINE_GAP = 3.1; // seconds per line
const SUNG = [0.74, 0.66, 0.8, 0.6];
const DURATION = 0.7 + LINES * LINE_GAP;
const BARS = 96;
/** Real-time length of each stage, in ms. Separation and listening are real progress: linear. */
const STAGE: Record<"separating" | "hearing" | "aligning", number> = { separating: 1500, hearing: 2600, aligning: 1100 };

const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

function buildSong(texts: string[], cjk: boolean): Line[] {
  return texts.slice(0, LINES).map((text, i) => {
    const start = 0.7 + i * LINE_GAP;
    const end = start + LINE_GAP * SUNG[i];
    const units = cjk ? Array.from(text) : text.split(" ");
    const weights = units.map((u, k) => (k === units.length - 1 ? 2.2 : 1) * Math.max(1, cjk ? 1 : u.length * 0.4));
    const total = weights.reduce((a, b) => a + b, 0);
    let cursor = start;
    const words = units.map((u, k) => {
      const d = (weights[k] / total) * (end - start);
      const w = { text: u, start: cursor, end: cursor + d };
      cursor += d;
      return w;
    });
    return { start, end, words };
  });
}

/** Deterministic, rounded bar heights so server and browser render the same markup. */
function buildWave(lines: Line[]) {
  let seed = 11;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const vocal: number[] = [];
  const backing: number[] = [];
  for (let i = 0; i < BARS; i++) {
    const t = ((i + 0.5) / BARS) * DURATION;
    const sung = lines.some((l) => t >= l.start && t <= l.end);
    vocal.push(Math.round((sung ? 0.45 + 0.55 * rand() : 0.04 + 0.05 * rand()) * 100) / 100);
    backing.push(Math.round((0.3 + 0.3 * rand() + (i % 8 === 0 ? 0.25 : 0)) * 100) / 100);
  }
  return { vocal, backing };
}

/**
 * How TuneSync times lyrics, worked through once on the phone itself: the
 * song splits into vocal and backing, the vocal is transcribed as a playhead
 * passes over it, and the heard words fly down into the lyric sheet — which
 * gains line times (plain text → synced) or word times (line-synced →
 * word by word). Then it plays, and the sheet follows the singer.
 */
export default function LyricsLab() {
  const t = useTranslations("home.lab");
  const tl = useTranslations("home.live");
  const locale = useLocale();
  const cjk = locale.startsWith("zh");
  const textKey = JSON.stringify(tl.raw("lines"));
  const lines = useMemo(() => buildSong(JSON.parse(textKey) as string[], cjk), [textKey, cjk]);
  const wave = useMemo(() => buildWave(lines), [lines]);
  const words = useMemo(() => lines.flatMap((l, li) => l.words.map((w, wi) => ({ ...w, li, wi }))), [lines]);

  const [mode, setMode] = useState<Mode>("word");
  const [phase, setPhase] = useState<Phase>("idle");
  const [run, setRun] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLOListElement>(null);

  // Stage machine.
  useEffect(() => {
    if (phase === "idle" || phase === "done") return;
    const reduced = prefersReducedMotion();
    const next: Record<string, Phase> = { separating: "hearing", hearing: "aligning", aligning: "done" };
    const id = window.setTimeout(() => setPhase(next[phase]), reduced ? 0 : STAGE[phase]);
    return () => window.clearTimeout(id);
  }, [phase, run]);

  // Aligning: each heard word flies from where it was heard to its place in the sheet.
  useLayoutEffect(() => {
    if (phase !== "aligning" || prefersReducedMotion()) return;
    const host = stage.current;
    const list = sheet.current;
    if (!host || !list) return;
    const tokens = Array.from(host.querySelectorAll<HTMLElement>(".lab-token"));
    const targets = Array.from(list.querySelectorAll<HTMLElement>(".lab-word"));
    const anims = tokens.map((tok, i) => {
      const a = tok.getBoundingClientRect();
      const b = targets[i]?.getBoundingClientRect();
      if (!b) return null;
      const dx = b.left + b.width / 2 - (a.left + a.width / 2);
      const dy = b.top + b.height / 2 - (a.top + a.height / 2);
      return tok.animate(
        [
          { transform: "translate(0, 0) scale(1)", opacity: 1 },
          { transform: `translate(${dx}px, ${dy}px) scale(1.15)`, opacity: 1, offset: 0.85 },
          { transform: `translate(${dx}px, ${dy}px) scale(1.15)`, opacity: 0 },
        ],
        { duration: 760, delay: i * (STAGE.aligning - 760) / Math.max(1, tokens.length), easing: "cubic-bezier(0.32, 1.1, 0.5, 1)", fill: "both" },
      );
    });
    return () => anims.forEach((a) => a?.cancel());
  }, [phase]);

  // Done: play the song once timed, the sheet following along. Time is real time: linear.
  useEffect(() => {
    if (phase !== "done") return;
    const host = stage.current;
    const list = sheet.current;
    if (!host || !list) return;
    const reduced = prefersReducedMotion();
    const lineEls = Array.from(list.querySelectorAll<HTMLElement>(".lab-line"));
    const wordEls = Array.from(list.querySelectorAll<HTMLElement>(".lab-word"));
    let frame = 0;
    let inView = true;
    let start = performance.now();
    let paused = 0;
    const paint = (time: number) => {
      host.style.setProperty("--play", (time / DURATION).toFixed(4));
      let active = -1;
      lines.forEach((l, i) => {
        if (time >= l.start - 0.1) active = i;
      });
      lineEls.forEach((el, i) => el.toggleAttribute("data-active", i === active));
      words.forEach((w, i) => {
        const p = mode === "line" ? (w.li === active ? 1 : 0) : w.li === active ? clamp((time - w.start) / (w.end - w.start)) : 0;
        wordEls[i].style.setProperty("--p", p.toFixed(3));
      });
    };
    if (reduced) {
      paint(lines[0].start + 1);
      return;
    }
    const tick = (now: number) => {
      frame = 0;
      if (!inView) return;
      paint(((now - start) / 1000) % DURATION);
      frame = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      if (!inView) paused = performance.now();
      else {
        start += paused ? performance.now() - paused : 0;
        paused = 0;
        if (!frame) frame = requestAnimationFrame(tick);
      }
    });
    io.observe(host);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      host.style.removeProperty("--play");
      wordEls.forEach((w) => w.style.removeProperty("--p"));
      lineEls.forEach((l) => l.removeAttribute("data-active"));
    };
  }, [phase, mode, lines, words]);

  const begin = () => {
    setRun((r) => r + 1);
    setPhase("separating");
  };
  const choose = (m: Mode) => {
    if (m === mode) return;
    setMode(m);
    setPhase("idle");
  };
  const busy = phase === "separating" || phase === "hearing" || phase === "aligning";
  const timedLines = mode === "word" || phase === "done";
  const timedWords = mode === "word" && phase === "done";

  return (
    <section className="lab" aria-labelledby="lab-title">
      <div className="container-page lab-grid">
        <div className="lab-copy">
          <Reveal variant="fade">
            <span className="section-kicker">{t("kicker")}</span>
          </Reveal>
          <Reveal variant="clip" delay={60}>
            <h2 id="lab-title" className="lab-title"><Phrases>{t("title")}</Phrases></h2>
          </Reveal>
        </div>

        <div ref={stage} className="lab-stage" data-phase={phase} data-mode={mode}>
          <div className="lab-bar">
            <span className="lab-seg" role="radiogroup" aria-label={t("modeLabel")} data-mode={mode}>
              <span className="lab-seg-thumb" aria-hidden />
              <button type="button" role="radio" aria-checked={mode === "word"} disabled={busy} onClick={() => choose("word")}>{t("mode.word")}</button>
              <button type="button" role="radio" aria-checked={mode === "line"} disabled={busy} onClick={() => choose("line")}>{t("mode.line")}</button>
            </span>
            <button type="button" className="lab-go" onClick={begin} disabled={busy} data-busy={busy ? "" : undefined}>
              {phase === "done" ? <RotateCcw className="size-4" /> : busy ? <span className="lab-go-ring" aria-hidden /> : <Sparkles className="size-4" />}
              <span key={phase}>{phase === "done" ? t("replay") : busy ? t(`step.${phase}`) : t(`generate.${mode}`)}</span>
            </button>
          </div>

          <div className="lab-wave" aria-hidden>
            <div className="lab-lane lab-lane-backing">
              <span className="lab-lane-label">{t("backing")}</span>
              {wave.backing.map((h, i) => <span key={i} className="lab-b" style={{ ["--h" as string]: String(h) }} />)}
            </div>
            <div className="lab-lane lab-lane-vocal">
              <span className="lab-lane-label">{t("vocal")}</span>
              {wave.vocal.map((h, i) => <span key={i} className="lab-b" style={{ ["--h" as string]: String(h), ["--x" as string]: String(Math.round(((i + 0.5) / BARS) * 1000) / 1000) }} />)}
            </div>
            <span className="lab-head" />
            <div className="lab-tokens">
              {words.map((w, i) => (
                <span
                  key={i}
                  className="lab-token"
                  style={{
                    left: `${(w.start / DURATION) * 100}%`,
                    ["--at" as string]: String(Math.round((w.start / DURATION) * 1000) / 1000),
                    ["--row" as string]: String(i % 2),
                  }}
                >
                  {w.text}
                </span>
              ))}
            </div>
          </div>

          <ol ref={sheet} className="lab-sheet" data-timed-lines={timedLines ? "" : undefined} data-timed-words={timedWords ? "" : undefined}>
            {lines.map((l, li) => (
              <li key={li} className="lab-line" style={{ ["--li" as string]: li }}>
                <span className="lab-time">{fmt(l.start)}</span>
                <span className="lab-words">
                  {l.words.map((w, wi) => (
                    <span key={wi} className="lab-word" style={{ ["--wi" as string]: wi }}>
                      {w.text}
                      {!cjk && wi < l.words.length - 1 ? " " : ""}
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ol>
          <p className="sr-only" aria-live="polite">{busy ? t(`step.${phase}`) : phase === "done" ? t(`done.${mode}`) : ""}</p>
        </div>
      </div>
    </section>
  );
}
