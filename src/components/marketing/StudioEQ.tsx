"use client";

import Phrases from "../site/Phrases";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Reveal from "./Reveal";
import { prefersReducedMotion, spring, stepSpring, type Spring } from "../../lib/spring";

/** The app's vocal EQ presets: high-pass, then low shelf / body / presence / high shelf gains in dB. */
const PRESETS = {
  flat: { hp: 40, gains: [0, 0, 0, 0] },
  warm: { hp: 65, gains: [2.5, 1, -1, 1] },
  full: { hp: 55, gains: [3, 1.5, 1, 1.5] },
  clear: { hp: 85, gains: [-1, -1, 3, 2] },
  bright: { hp: 90, gains: [-1.5, 0, 2.5, 4] },
  broadcast: { hp: 100, gains: [1, 2, 3, 2] },
} as const;
type PresetKey = keyof typeof PRESETS | "custom";
const PRESET_KEYS = Object.keys(PRESETS) as (keyof typeof PRESETS)[];

const BANDS = [
  { id: "low", kind: "lowShelf", f: 160, q: 0.7, range: [60, 400] },
  { id: "body", kind: "peak", f: 450, q: 1, range: [200, 1200] },
  { id: "presence", kind: "peak", f: 3200, q: 1, range: [1200, 7000] },
  { id: "air", kind: "highShelf", f: 10000, q: 0.7, range: [6000, 16000] },
] as const;

const FS = 48000;
const F_MIN = 20;
const F_MAX = 20000;
const DB = 12;
const W = 640;
const H = 300;
const BARS = 56;

const xOf = (f: number) => (Math.log(f / F_MIN) / Math.log(F_MAX / F_MIN)) * W;
const fOf = (x: number) => F_MIN * Math.pow(F_MAX / F_MIN, x / W);
const yOf = (db: number) => H / 2 - (db / DB) * (H / 2 - 18);
const dbOf = (y: number) => ((H / 2 - y) / (H / 2 - 18)) * DB;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const fmtHz = (f: number) => (f >= 1000 ? `${(f / 1000).toFixed(f >= 10000 ? 0 : 1)} kHz` : `${Math.round(f)} Hz`);
const fmtDb = (g: number) => `${g > 0.05 ? "+" : g < -0.05 ? "−" : ""}${Math.abs(g).toFixed(1)} dB`;

/** |H(f)| in dB of an RBJ-cookbook biquad. */
function biquadDb(kind: string, f0: number, gain: number, q: number, f: number) {
  const A = Math.pow(10, gain / 40);
  const w0 = (2 * Math.PI * f0) / FS;
  const cw = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  let b0, b1, b2, a0, a1, a2;
  if (kind === "peak") {
    [b0, b1, b2] = [1 + alpha * A, -2 * cw, 1 - alpha * A];
    [a0, a1, a2] = [1 + alpha / A, -2 * cw, 1 - alpha / A];
  } else if (kind === "lowShelf" || kind === "highShelf") {
    const s = kind === "lowShelf" ? 1 : -1;
    const r = 2 * Math.sqrt(A) * alpha;
    b0 = A * (A + 1 - s * (A - 1) * cw + r);
    b1 = s * 2 * A * (A - 1 - s * (A + 1) * cw);
    b2 = A * (A + 1 - s * (A - 1) * cw - r);
    a0 = A + 1 + s * (A - 1) * cw + r;
    a1 = -s * 2 * (A - 1 + s * (A + 1) * cw);
    a2 = A + 1 + s * (A - 1) * cw - r;
  } else {
    // 2nd-order high-pass, Butterworth Q.
    [b0, b1, b2] = [(1 + cw) / 2, -(1 + cw), (1 + cw) / 2];
    [a0, a1, a2] = [1 + alpha, -2 * cw, 1 - alpha];
  }
  const w = (2 * Math.PI * f) / FS;
  const [c1, s1, c2, s2] = [Math.cos(w), Math.sin(w), Math.cos(2 * w), Math.sin(2 * w)];
  const nr = b0 + b1 * c1 + b2 * c2;
  const ni = -(b1 * s1 + b2 * s2);
  const dr = a0 + a1 * c1 + a2 * c2;
  const di = -(a1 * s1 + a2 * s2);
  return 10 * Math.log10((nr * nr + ni * ni) / (dr * dr + di * di));
}

/** A sung vocal's rough long-term spectrum: chest weight, a formant hump, then roll-off. */
const vocalShape = (f: number) => {
  const l = Math.log2(f);
  return -Math.pow((l - Math.log2(500)) / 2.1, 2) * 9 + Math.exp(-Math.pow((l - Math.log2(2800)) / 0.7, 2)) * 5 - (f < 90 ? (90 - f) / 6 : 0);
};

/**
 * The recording studio's vocal EQ, working. Picking a preset doesn't swap
 * one picture for another: every band springs to its new gain, so the curve
 * bends into shape — and the vocal's spectrum behind it, and the loudness
 * meter beside it, follow the same numbers. Handles drag in frequency and
 * gain; the moment you touch one, the preset becomes Custom.
 */
export default function StudioEQ() {
  const t = useTranslations("home.studio");
  const root = useRef<HTMLElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [preset, setPreset] = useState<PresetKey>("warm");
  const api = useRef({ apply: (_k: keyof typeof PRESETS) => {} });

  useEffect(() => {
    const sec = root.current;
    const el = svg.current;
    if (!sec || !el) return;
    const reduced = prefersReducedMotion();
    const curve = el.querySelector<SVGPathElement>(".eq-curve")!;
    const fill = el.querySelector<SVGPathElement>(".eq-fill")!;
    const bars = Array.from(el.querySelectorAll<SVGRectElement>(".eq-bar"));
    const nodes = Array.from(el.querySelectorAll<SVGGElement>(".eq-node"));
    const meter = sec.querySelector<HTMLElement>(".eq-meter")!;
    const lufsEl = sec.querySelector<HTMLElement>(".eq-lufs-value")!;
    const peakEl = sec.querySelector<HTMLElement>(".eq-peak-value")!;

    const start = PRESETS.warm;
    const gains: Spring[] = start.gains.map((g) => spring(g));
    const freqs: number[] = BANDS.map((b) => b.f);
    const hp = spring(start.hp);
    const noise = Array.from({ length: BARS }, () => ({ v: 0, target: 0 }));
    let loud = -14;
    let inView = false;
    let frame = 0;
    let last = 0;
    let dragging: { i: number; id: number } | null = null;
    let lastNoise = 0;

    const response = (f: number) =>
      biquadDb("highPass", hp.x, 0, Math.SQRT1_2, f) +
      BANDS.reduce((sum, b, i) => sum + biquadDb(b.kind, freqs[i], gains[i].x, b.q, f), 0);

    const paint = (now: number, dt: number) => {
      const pts: string[] = [];
      for (let x = 0; x <= W; x += 4) pts.push(`${x},${clamp(yOf(response(fOf(x))), 2, H - 2).toFixed(1)}`);
      const d = `M${pts.join("L")}`;
      curve.setAttribute("d", d);
      fill.setAttribute("d", `${d}L${W},${H / 2}L0,${H / 2}Z`);

      nodes.forEach((n, i) => {
        const g = i === 0 ? 0 : gains[i - 1].x;
        const f = i === 0 ? hp.x : freqs[i - 1];
        n.setAttribute("transform", `translate(${xOf(f).toFixed(1)} ${yOf(i === 0 ? -3 : g).toFixed(1)})`);
        n.setAttribute("aria-valuenow", (i === 0 ? f : g).toFixed(1));
        n.setAttribute("aria-valuetext", i === 0 ? fmtHz(f) : `${fmtHz(f)}, ${fmtDb(g)}`);
      });

      // The vocal's spectrum, shaped by the same response the curve draws.
      const animate = inView && !reduced;
      if (animate && now - lastNoise > 90) {
        lastNoise = now;
        noise.forEach((n) => (n.target = (Math.random() - 0.5) * 7));
      }
      let peak = -60; // noise-free, so the limiter answers to the EQ rather than to jitter
      let energy = 0;
      bars.forEach((b, i) => {
        const f = fOf(((i + 0.5) / BARS) * W);
        noise[i].v += (noise[i].target - noise[i].v) * Math.min(1, dt * 14);
        const clean = vocalShape(f) + response(f);
        const db = clean + (animate ? noise[i].v : 0);
        peak = Math.max(peak, clean);
        if (f > 100 && f < 8000) energy += Math.pow(10, db / 10);
        const h = clamp((db + 30) / 40, 0, 1) * (H * 0.62);
        b.setAttribute("y", (H - h).toFixed(1));
        b.setAttribute("height", h.toFixed(1));
      });

      // Loudness rides on the same energy; the limiter holds the peak at −1 dBTP.
      const target = -12 + (10 * Math.log10(energy / 24) - 1.5) * 0.9;
      loud += (target - loud) * Math.min(1, dt * 6);
      const rawPeak = -2.6 + peak + (animate ? noise[0].v * 0.04 : 0);
      const limiting = rawPeak > -1;
      const tp = Math.min(rawPeak, -1);
      meter.style.setProperty("--lufs", clamp((loud + 30) / 30, 0, 1).toFixed(3));
      meter.style.setProperty("--peak", clamp((tp + 30) / 30, 0, 1).toFixed(3));
      meter.toggleAttribute("data-limiting", limiting);
      lufsEl.textContent = loud.toFixed(1);
      peakEl.textContent = tp.toFixed(1);
    };

    const tick = (now: number) => {
      frame = 0;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      for (const s of [...gains, hp]) {
        if (reduced) {
          s.x = s.target;
          s.v = 0;
        } else stepSpring(s, 210, 0.62, dt); // a touch under-damped: the curve settles like a string
      }
      paint(now, dt);
      const moving = [...gains, hp].some((s) => Math.abs(s.target - s.x) > 0.005 || Math.abs(s.v) > 0.02);
      if (moving || dragging || (inView && !reduced)) frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };

    api.current.apply = (k) => {
      PRESETS[k].gains.forEach((g, i) => (gains[i].target = g));
      hp.target = PRESETS[k].hp;
      BANDS.forEach((b, i) => (freqs[i] = b.f));
      wake();
    };

    // Handles follow the pointer 1:1 in both axes.
    const toLocal = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
    };
    const moveTo = (i: number, x: number, y: number) => {
      if (i === 0) {
        hp.x = hp.target = clamp(fOf(x), 30, 200);
        hp.v = 0;
      } else {
        const b = BANDS[i - 1];
        freqs[i - 1] = clamp(fOf(x), b.range[0], b.range[1]);
        const g = gains[i - 1];
        g.x = g.target = Math.round(clamp(dbOf(y), -DB, DB) * 10) / 10;
        g.v = 0;
      }
    };
    const onDown = (e: PointerEvent) => {
      const n = (e.target as Element).closest<SVGGElement>(".eq-node");
      if (!n) return;
      const i = nodes.indexOf(n);
      dragging = { i, id: e.pointerId };
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic pointers can't be captured */
      }
      n.toggleAttribute("data-active", true);
      setPreset("custom");
      e.preventDefault();
      wake();
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging || e.pointerId !== dragging.id) return;
      const [x, y] = toLocal(e);
      moveTo(dragging.i, x, y);
    };
    const onUp = () => {
      if (!dragging) return;
      nodes[dragging.i].toggleAttribute("data-active", false);
      dragging = null;
      wake();
    };
    const onKey = (e: KeyboardEvent) => {
      const n = (e.target as Element).closest<SVGGElement>(".eq-node");
      if (!n) return;
      const i = nodes.indexOf(n);
      const f = i === 0 ? hp.target : freqs[i - 1];
      const g = i === 0 ? 0 : gains[i - 1].target;
      let x = xOf(f);
      let gy = g;
      if (e.key === "ArrowLeft") x -= 8;
      else if (e.key === "ArrowRight") x += 8;
      else if (e.key === "ArrowUp") gy += 0.5;
      else if (e.key === "ArrowDown") gy -= 0.5;
      else return;
      e.preventDefault();
      setPreset("custom");
      if (i === 0) hp.target = clamp(fOf(x), 30, 200);
      else {
        freqs[i - 1] = clamp(fOf(x), BANDS[i - 1].range[0], BANDS[i - 1].range[1]);
        gains[i - 1].target = clamp(gy, -DB, DB);
      }
      wake();
    };

    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      wake();
    });
    paint(performance.now(), 0);
    io.observe(el);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    el.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("keydown", onKey);
    };
  }, []);

  const choose = (k: keyof typeof PRESETS) => {
    setPreset(k);
    api.current.apply(k);
  };
  const gridF = [50, 100, 200, 500, 1000, 2000, 5000, 10000];

  return (
    <section ref={root} className="eq" aria-labelledby="eq-title">
      <div className="container-page eq-grid">
        <div className="eq-copy">
          <Reveal variant="fade">
            <span className="section-kicker">{t("kicker")}</span>
          </Reveal>
          <Reveal variant="clip" delay={60}>
            <h2 id="eq-title" className="eq-title"><Phrases>{t("title")}</Phrases></h2>
          </Reveal>
        </div>

        <Reveal variant="lift" delay={120} className="eq-panel">
          <div className="eq-presets" role="radiogroup" aria-label={t("presets")}>
            {PRESET_KEYS.map((k) => (
              <button key={k} type="button" role="radio" aria-checked={preset === k} className="eq-preset" onClick={() => choose(k)}>
                {t(`preset.${k}`)}
              </button>
            ))}
            <span className="eq-preset is-custom" data-on={preset === "custom" ? "" : undefined} aria-hidden={preset !== "custom"}>
              {t("preset.custom")}
            </span>
          </div>

          <svg ref={svg} className="eq-graph" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={t("graph")}>
            <g className="eq-bars" aria-hidden>
              {Array.from({ length: BARS }, (_, i) => (
                <rect key={i} className="eq-bar" x={(i / BARS) * W + 1.5} width={W / BARS - 3} y={H} height={0} rx={2} />
              ))}
            </g>
            <g className="eq-gridlines" aria-hidden>
              {gridF.map((f) => (
                <line key={f} x1={xOf(f)} x2={xOf(f)} y1={0} y2={H} />
              ))}
              {[-6, 6].map((g) => (
                <line key={g} x1={0} x2={W} y1={yOf(g)} y2={yOf(g)} />
              ))}
              <line className="is-zero" x1={0} x2={W} y1={H / 2} y2={H / 2} />
              {gridF.map((f) => (
                <text key={`t${f}`} x={xOf(f) + 4} y={H - 6}>{f >= 1000 ? `${f / 1000}k` : f}</text>
              ))}
            </g>
            <path className="eq-fill" aria-hidden />
            <path className="eq-curve" aria-hidden />
            {["highPass", ...BANDS.map((b) => b.id)].map((id, i) => (
              <g
                key={id}
                className="eq-node"
                data-band={id}
                tabIndex={0}
                role="slider"
                aria-label={t(`band.${id}`)}
                aria-valuemin={i === 0 ? 30 : -DB}
                aria-valuemax={i === 0 ? 200 : DB}
              >
                <circle className="eq-node-hit" r={34} />
                <circle className="eq-node-dot" r={i === 0 ? 7 : 9} />
                <text className="eq-node-label" y={-17}>{i === 0 ? "HP" : i}</text>
              </g>
            ))}
          </svg>

          <div className="eq-meter" role="group" aria-label={t("loudness")}>
            <div className="eq-meter-bar" aria-hidden>
              <span className="eq-meter-fill" />
              <span className="eq-meter-target" />
              <span className="eq-meter-peak" />
            </div>
            <dl className="eq-readouts">
              <div>
                <dt>{t("loudness")}</dt>
                <dd><span className="eq-lufs-value">−14.0</span> LUFS</dd>
              </div>
              <div>
                <dt>{t("truePeak")}</dt>
                <dd><span className="eq-peak-value">−1.0</span> dBTP</dd>
              </div>
              <div className="eq-limiter">
                <dt>{t("limiter")}</dt>
                <dd><span className="eq-led" /></dd>
              </div>
            </dl>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
