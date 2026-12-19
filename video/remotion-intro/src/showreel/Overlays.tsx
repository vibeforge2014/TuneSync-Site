import type { CSSProperties } from "react";
import { AbsoluteFill, Img, useCurrentFrame } from "remotion";
import { useSpectrum } from "./Backdrop";
import { shared, useCopy, useLang, useStage } from "./copy";
import { poseAt } from "./pose";
import {
  BEAT,
  clamp01,
  ease,
  easeIn,
  easeInOut,
  kick,
  lerp,
  rand,
  S,
  SNAP,
  SOFT,
  sp,
  WHIP,
} from "./timeline";

export const FONT =
  '"SF Pro Display", -apple-system, "PingFang SC", "Helvetica Neue", sans-serif';
export const CORAL = "#ff6a45";

export const on = (f: number, start: number, cfg = SOFT) =>
  f >= start ? sp(f, start, cfg) : 0;
export const abs = (style: CSSProperties): CSSProperties => ({
  position: "absolute",
  ...style,
});

// ───────────────────────── 片头：信号线 → 圆 → 图标 + 字标 ─────────────────────────
export const Opening = () => {
  const f = useCurrentFrame();
  const spectrum = useSpectrum(32);
  const { W, H, P } = useStage();
  if (f > S.explode + 10) return null;
  const MX = W / 2;
  const MY = H / 2;
  const width = ease(f, 6, 80) * Math.min(1500, W * 0.86);
  const curl = easeInOut(f, 100, 168);
  const fade = 1 - ease(f, 166, 186);
  const energy = spectrum.slice(4, 20).reduce((a, b) => a + b, 0) / 16;
  const N = 220;
  const R = 112;
  const pts: string[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const env = Math.sin(Math.PI * u);
    const wave =
      (Math.sin(u * 38 + f * 0.21) * 0.6 +
        Math.sin(u * 91 - f * 0.33) * 0.3 +
        Math.sin(u * 17 + f * 0.08) * 0.5) *
      env *
      (14 + 90 * energy + 30 * ease(f, 20, 100));
    const lx = MX + (u - 0.5) * width;
    const ly = MY + wave * (1 - curl * 0.85);
    const a = -Math.PI / 2 + u * Math.PI * 2 + (1 - curl) * 0.6;
    const cr = R + wave * 0.15;
    const cx = MX + Math.cos(a) * cr;
    const cy = MY + Math.sin(a) * cr;
    pts.push(
      `${lerp(lx, cx, curl).toFixed(1)},${lerp(ly, cy, curl).toFixed(1)}`,
    );
  }
  const word = "TuneSync";
  const exit = ease(f, 224, 242);
  return (
    <AbsoluteFill style={{ fontFamily: FONT }}>
      {fade > 0 && (
        <svg
          width={W}
          height={H}
          style={{ position: "absolute", inset: 0, opacity: fade }}
        >
          <defs>
            <linearGradient id="sr-line" x1="0" x2="1">
              <stop offset="0" stopColor="#ff6a45" stopOpacity="0" />
              <stop offset="0.5" stopColor="#ffd2c2" />
              <stop offset="1" stopColor="#ff6a45" stopOpacity="0" />
            </linearGradient>
            <filter id="sr-glow" x="-20%" y="-50%" width="140%" height="200%">
              <feGaussianBlur stdDeviation="6" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <polyline
            points={pts.join(" ")}
            fill="none"
            stroke={curl > 0.5 ? "#ff8a66" : "url(#sr-line)"}
            strokeWidth={3 + 2 * curl}
            strokeLinejoin="round"
            filter="url(#sr-glow)"
          />
        </svg>
      )}
      {/* 字标：从图标背后向两侧展开 */}
      {f >= 184 &&
        [word.slice(0, 4), word.slice(4)].map((half, side) => (
          <div
            key={half}
            style={abs({
              top: MY - 90,
              height: 180,
              display: "flex",
              alignItems: "center",
              fontSize: P ? 118 : 150,
              fontWeight: 800,
              letterSpacing: -3,
              color: "#fff",
              [side === 0 ? "right" : "left"]: MX + 150,
              opacity: 1 - exit,
              filter: exit > 0 ? `blur(${exit * 14}px)` : undefined,
              transform: `translateX(${(side === 0 ? -1 : 1) * exit * 120}px)`,
            })}
          >
            {half.split("").map((ch, i) => {
              // 离图标越近的字母越先出来
              const order = side === 0 ? 3 - i : i;
              const p = on(f, 186 + order * 3, SNAP);
              const travel = (side === 0 ? 1 : -1) * (180 + order * 85);
              return (
                <span
                  key={i}
                  style={{
                    display: "inline-block",
                    opacity: Math.min(1, p * 1.5),
                    transform: `translateX(${(1 - p) * travel}px)`,
                    filter: `blur(${(1 - Math.min(1, p)) * 10}px)`,
                  }}
                >
                  {ch}
                </span>
              );
            })}
          </div>
        ))}
    </AbsoluteFill>
  );
};

// ───────────────────────── 通用：遮罩逐行升起 ─────────────────────────
export const MaskLine = ({
  text,
  start,
  end,
  size,
  style,
  accent,
}: {
  text: string;
  start: number;
  end: number;
  size: number;
  style: CSSProperties;
  accent?: string;
}) => {
  const f = useCurrentFrame();
  const p = on(f, start, SNAP);
  const out = easeIn(f, end, end + 18);
  if (f < start || out >= 1) return null;
  const parts = accent ? text.split(accent) : [text];
  return (
    <div
      style={abs({ overflow: "hidden", paddingBottom: size * 0.12, ...style })}
    >
      <div
        style={{
          fontSize: size,
          lineHeight: 1.08,
          fontWeight: 800,
          letterSpacing: size * -0.01,
          color: "#fff",
          whiteSpace: "nowrap",
          transform: `translateY(${(1 - p) * 110 - out * 110}%) skewY(${(1 - p) * 6}deg)`,
        }}
      >
        {parts.map((pt, i) => (
          <span key={i}>
            {pt}
            {accent && i < parts.length - 1 && (
              <span style={{ color: CORAL }}>{accent}</span>
            )}
          </span>
        ))}
      </div>
    </div>
  );
};

// ───────────────────────── 02 分层爆炸：标题 ─────────────────────────
export const ExplodeTitle = () => {
  const { explode } = useCopy();
  const { P } = useStage();
  const gap = explode.size * 1.19;
  // 竖屏标题放在上方，手机在下
  const left = P ? 90 : 150;
  const baseTop = P ? 400 : 520;
  return (
    <AbsoluteFill style={{ fontFamily: FONT }}>
      <MaskLine
        text={explode.lines[0]}
        start={S.explode + 60}
        end={S.explode + 196}
        size={explode.size}
        style={{ left, top: baseTop - gap }}
      />
      <MaskLine
        text={explode.lines[1]}
        accent={explode.accent}
        start={S.explode + 90}
        end={S.explode + 200}
        size={explode.size}
        style={{ left, top: baseTop }}
      />
    </AbsoluteFill>
  );
};

// ───────────────────────── 03 来源：滚筒 + 光迹 ─────────────────────────
export const SourcesReel = () => {
  const f = useCurrentFrame();
  const copy = useCopy();
  const { W, H, P } = useStage();
  const SOURCES = copy.sources;
  if (f < S.sources - 10 || f > S.wall + 30) return null;
  const step = 360 / 10;
  let angle = 0;
  for (let i = 1; i < SOURCES.length; i++)
    angle += on(f, S.sources + i * BEAT, SNAP) * step;
  const enter = on(f, S.sources - 6, SNAP);
  const exit = easeIn(f, S.wall - 14, S.wall + 10);
  const R = 150;
  const pose = poseAt(f, P);
  // 横屏：光迹从左侧文字流向右侧手机；竖屏：从上方文字落进下方手机
  const target = P
    ? { x: pose.x * W, y: pose.y * H - 470 }
    : { x: pose.x * W - 150, y: pose.y * H };
  const origin = P ? { x: W / 2, y: 520 } : { x: 840, y: 560 };
  // 发散方向：横屏沿 y，竖屏沿 x
  const spreadO = P ? 520 : 70;
  const spreadT = P ? 380 : 420;

  const streaks = [];
  for (let b = 0; b < 8; b++) {
    const t0 = S.sources + b * BEAT;
    for (let j = 0; j < 12; j++) {
      const seed = b * 40 + j;
      const delay = rand(seed) * 6;
      const t = (f - t0 - delay) / 16;
      if (t <= 0 || t >= 1.3) continue;
      const head = Math.min(1, t);
      const tail = Math.max(0, t - 0.5);
      const jo = (rand(seed + 1) - 0.5) * spreadO;
      const jt = (rand(seed + 2) - 0.5) * spreadT;
      const jc = (rand(seed + 3) - 0.5) * 60;
      const o = P
        ? { x: origin.x + jo, y: origin.y }
        : { x: origin.x, y: origin.y + jo };
      const t2 = P
        ? { x: target.x + jt, y: target.y }
        : { x: target.x, y: target.y + jt };
      const c = P
        ? { x: (o.x + t2.x) / 2 + jc, y: (o.y + t2.y) / 2 }
        : { x: (o.x + t2.x) / 2, y: (o.y + t2.y) / 2 + jc };
      const q = (u: number) => ({
        x: (1 - u) * (1 - u) * o.x + 2 * (1 - u) * u * c.x + u * u * t2.x,
        y: (1 - u) * (1 - u) * o.y + 2 * (1 - u) * u * c.y + u * u * t2.y,
      });
      const pts = [0, 0.25, 0.5, 0.75, 1].map((k) => q(lerp(tail, head, k)));
      streaks.push(
        <polyline
          key={seed}
          points={pts.map((p) => `${p.x},${p.y}`).join(" ")}
          fill="none"
          stroke={j % 3 === 0 ? "#fff" : CORAL}
          strokeOpacity={0.85 * (1 - Math.max(0, t - 1) / 0.3)}
          strokeWidth={j % 3 === 0 ? 1.5 : 2.5}
          strokeLinecap="round"
        />,
      );
    }
  }

  return (
    <AbsoluteFill style={{ fontFamily: FONT, opacity: 1 - exit }}>
      <svg
        width={W}
        height={H}
        style={{
          position: "absolute",
          inset: 0,
          filter: "drop-shadow(0 0 6px rgba(255,106,69,.8))",
        }}
      >
        {streaks}
      </svg>
      <div
        style={abs({
          left: P ? 90 : 150,
          top: P ? 200 : 330,
          overflow: "hidden",
        })}
      >
        <div
          style={{
            fontSize: 84,
            fontWeight: 700,
            color: "rgba(255,255,255,.62)",
            transform: `translateY(${(1 - enter) * 110}%)`,
          }}
        >
          {copy.sourcesLead}
        </div>
      </div>
      <div
        style={abs({
          left: P ? 90 : 150,
          top: P ? 330 : 470,
          width: P ? W - 120 : 900,
          height: 160,
          perspective: 900,
          maskImage:
            "linear-gradient(to bottom, transparent 4%, black 34%, black 66%, transparent 96%)",
        })}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            transformStyle: "preserve-3d",
            transform: `translateZ(${-R}px) rotateX(${angle}deg)`,
          }}
        >
          {SOURCES.map((name, i) => {
            const rel = (((i * step - angle) % 360) + 360) % 360;
            const d = Math.min(rel, 360 - rel);
            return (
              <div
                key={name}
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  height: 160,
                  lineHeight: "160px",
                  fontSize: P ? 124 : 140,
                  fontWeight: 800,
                  letterSpacing: -3,
                  whiteSpace: "nowrap",
                  color: d < step / 2 ? "#fff" : "rgba(255,255,255,.18)",
                  textShadow:
                    d < step / 2
                      ? `0 0 ${30 + 30 * kick(f)}px rgba(255,106,69,.7)`
                      : "none",
                  backfaceVisibility: "hidden",
                  opacity: d > 80 ? 0 : 1,
                  transform: `rotateX(${-i * step}deg) translateZ(${R}px)`,
                }}
              >
                {name}
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ───────────────────────── 05 播放器：分列标题 ─────────────────────────
const RiseChars = ({
  text,
  start,
  x,
  align,
  size,
  top,
}: {
  text: string;
  start: number;
  x: number;
  align: "left" | "right";
  size: number;
  /** 竖屏：整行居中，放在给定的 top */
  top?: number;
}) => {
  const f = useCurrentFrame();
  const out = easeIn(f, S.lyrics - 26, S.lyrics - 4);
  const centered = top !== undefined;
  const breath = 1 + 0.025 * kick(f, 4);
  return (
    <div
      style={abs({
        ...(centered
          ? { top, left: 0, right: 0, justifyContent: "center" }
          : { top: 540 - size * 0.6, [align]: x }),
        display: "flex",
        fontSize: size,
        fontWeight: 800,
        color: "#fff",
        transform: `scale(${breath})`,
        transformOrigin: centered
          ? "50% 50%"
          : align === "left"
            ? "0% 50%"
            : "100% 50%",
        filter: out > 0 ? `blur(${out * 16}px)` : undefined,
        opacity: 1 - out,
      })}
    >
      {text.split("").map((ch, i) => {
        const p = on(f, start + i * 5, SNAP);
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              whiteSpace: "pre",
              opacity: Math.min(1, p * 1.4),
              transform: `translateY(${(1 - p) * 120}px) rotate(${(1 - p) * (align === "left" ? -14 : 14)}deg)`,
            }}
          >
            {ch}
          </span>
        );
      })}
    </div>
  );
};

export const PlayerTitle = () => {
  const f = useCurrentFrame();
  const { player } = useCopy();
  const { H, P } = useStage();
  if (f < S.player || f > S.lyrics) return null;
  return (
    <AbsoluteFill style={{ fontFamily: FONT }}>
      <RiseChars
        text={player.left}
        start={S.player + 14}
        x={170}
        align="left"
        size={player.size}
        top={P ? 170 : undefined}
      />
      <RiseChars
        text={player.right}
        start={S.player + 34}
        x={190}
        align="right"
        size={player.size}
        top={P ? H - 330 : undefined}
      />
    </AbsoluteFill>
  );
};

// ───────────────────────── 06 歌词：按真实演唱时长逐词扫光，间奏三点呼吸 ─────────────────────────
// 每句扫光窗口；词与词按 copy.lyrics.weights 分配时长（唱多久扫多久）
const LYRIC_TIMING = [
  { y: 300, enter: S.lyrics + 30, from: S.lyrics + 54, to: S.lyrics + 122 },
  { y: 560, enter: S.lyrics + 58, from: S.lyrics + 124, to: S.lyrics + 180 },
];
// 第二句唱完后的间奏：三个点依次充满（与 App 里间奏行的呼吸点一致）
const INTERLUDE = { from: S.lyrics + 184, to: S.lyrics + 222 };

/** 一句歌词里每个词的 [开始帧, 结束帧] */
const wordWindows = (weights: number[], from: number, to: number) => {
  const total = weights.reduce((a, b) => a + b, 0);
  let t = from;
  return weights.map((w) => {
    const start = t;
    t += ((to - from) * w) / total;
    return [start, t] as const;
  });
};

const InterludeDots = ({ top, scatter }: { top: number; scatter: number }) => {
  const f = useCurrentFrame();
  const appear = on(f, INTERLUDE.from - 6, SNAP);
  if (f < INTERLUDE.from - 6) return null;
  const per = (INTERLUDE.to - INTERLUDE.from) / 3;
  const breath = 1 + 0.12 * Math.sin(((f - INTERLUDE.from) / 40) * Math.PI * 2);
  return (
    <div
      style={abs({
        left: 0,
        right: 0,
        top,
        display: "flex",
        justifyContent: "center",
        gap: 34,
        opacity: Math.min(1, appear * 1.4) * (1 - scatter),
        transform: `translateY(${(1 - appear) * 40 + scatter * 120}px) scale(${breath})`,
        filter: scatter > 0 ? `blur(${scatter * 12}px)` : undefined,
      })}
    >
      {[0, 1, 2].map((i) => {
        const fill = clamp01((f - INTERLUDE.from - i * per) / per);
        return (
          <div
            key={i}
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              background: `rgba(255,255,255,${0.2 + 0.8 * fill})`,
              boxShadow: `0 0 ${30 * fill}px rgba(255,106,69,${0.8 * fill})`,
              transform: `scale(${0.8 + 0.3 * fill})`,
            }}
          />
        );
      })}
    </div>
  );
};

export const Lyrics = () => {
  const f = useCurrentFrame();
  const { lyrics } = useCopy();
  const { P } = useStage();
  if (f < S.lyrics + 30 || f > S.stems + 4) return null;
  const scatter = easeIn(f, S.stems - 22, S.stems + 2);
  // 竖屏字号收小，英文允许折行
  const size = P ? (lyrics.byWord ? 104 : 108) : lyrics.size;
  const tops = P
    ? lyrics.byWord
      ? [480, 900]
      : [540, 900]
    : [LYRIC_TIMING[0].y, LYRIC_TIMING[1].y];
  const dotsTop = P ? (lyrics.byWord ? 1360 : 1180) : 830;
  return (
    <AbsoluteFill style={{ fontFamily: FONT }}>
      {lyrics.lines.map((words, li) => {
        const line = LYRIC_TIMING[li];
        const windows = wordWindows(lyrics.weights[li], line.from, line.to);
        // 中文：词内逐字；英文：整词
        const units = words.flatMap((word, wi) =>
          lyrics.byWord
            ? [{ text: word, wi, ci: 0, n: 1 }]
            : word.split("").map((ch, ci) => ({ text: ch, wi, ci, n: word.length })),
        );
        return (
          <div
            key={li}
            style={abs({
              // 竖屏英文收窄行宽，让每句均匀折成两行
              left: P ? (lyrics.byWord ? 120 : 60) : 0,
              right: P ? (lyrics.byWord ? 120 : 60) : 0,
              top: tops[li],
              display: "flex",
              flexWrap: P ? "wrap" : "nowrap",
              justifyContent: "center",
              columnGap: lyrics.byWord ? size * 0.32 : 0,
              fontSize: size,
              lineHeight: `${size * 1.25}px`,
              fontWeight: 800,
              letterSpacing: lyrics.byWord ? -size * 0.015 : 0,
            })}
          >
            {units.map((unit, i) => {
              const p = on(f, line.enter + i * (lyrics.byWord ? 5 : 3), SNAP);
              const [ws, we] = windows[unit.wi];
              const fill = clamp01(((f - ws) / (we - ws)) * unit.n - unit.ci);
              const seed = li * 20 + i;
              const sx = (rand(seed) - 0.5) * 900 * scatter;
              const sy = (rand(seed + 5) - 0.5) * 600 * scatter;
              const rot = (rand(seed + 9) - 0.5) * 120 * scatter;
              // 正在唱的词整体微微放大
              const singing = f >= ws && f < we ? 1 : 0;
              return (
                <span
                  key={i}
                  style={{
                    position: "relative",
                    display: "inline-block",
                    minWidth: lyrics.byWord ? undefined : size,
                    textAlign: "center",
                    opacity: Math.min(1, p * 1.3) * (1 - scatter),
                    transform: `perspective(800px) translate(${sx}px, ${sy}px) rotateX(${(1 - p) * -95}deg) rotate(${rot}deg) scale(${1 + 0.05 * singing})`,
                    filter: scatter > 0 ? `blur(${scatter * 12}px)` : undefined,
                  }}
                >
                  <span style={{ color: "rgba(255,255,255,.2)" }}>
                    {unit.text}
                  </span>
                  <span
                    style={{
                      position: "absolute",
                      inset: 0,
                      color: "#fff",
                      clipPath: `inset(-20% ${(1 - fill) * 100}% -20% 0)`,
                      textShadow: `0 0 34px rgba(255,106,69,${0.4 + 0.5 * fill})`,
                    }}
                  >
                    {unit.text}
                  </span>
                </span>
              );
            })}
          </div>
        );
      })}
      <InterludeDots top={dotsTop} scatter={scatter} />
    </AbsoluteFill>
  );
};

// ───────────────────────── 07 人声分离：声波一分为二 ─────────────────────────
export const Stems = () => {
  const f = useCurrentFrame();
  const { stems } = useCopy();
  const { W, H, P } = useStage();
  const spectrum = useSpectrum(32);
  if (f < S.stems - 4 || f > S.studio + 4) return null;
  // 竖屏把声波放到手机下方
  const waveY = P ? H * 0.47 + 470 : 540;
  const split = on(f, S.stems + 4, SNAP) - on(f, S.stems + 120, SNAP);
  const life =
    ease(f, S.stems - 4, S.stems + 6) *
    (1 - easeIn(f, S.studio - 16, S.studio));
  const energy = spectrum.slice(2, 16).reduce((a, b) => a + b, 0) / 14;
  const path = (phase: number, amp: number, yOff: number) => {
    const pts: string[] = [];
    for (let i = 0; i <= 160; i++) {
      const u = i / 160;
      const x = u * W;
      const env = Math.pow(Math.sin(Math.PI * u), 0.6);
      const y =
        waveY +
        yOff +
        (Math.sin(u * 44 + f * 0.25 + phase) * 0.55 +
          Math.sin(u * 13 - f * 0.11 + phase * 2) * 0.45) *
          env *
          amp *
          (0.4 + energy * 1.4);
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(" ");
  };
  const gap = (P ? 120 : 300) * split;
  const headline = on(f, S.stems + 140, SNAP);
  return (
    <AbsoluteFill style={{ fontFamily: FONT, opacity: life }}>
      <svg
        width={W}
        height={H}
        style={{
          position: "absolute",
          inset: 0,
          filter: "drop-shadow(0 0 10px rgba(255,255,255,.35))",
        }}
      >
        <polyline
          points={path(0, 70, -gap)}
          fill="none"
          stroke={split > 0.05 ? "rgb(255,98,64)" : "#fff"}
          strokeWidth={4}
        />
        <polyline
          points={path(1.7, 70, gap)}
          fill="none"
          stroke={split > 0.05 ? "rgb(98,118,255)" : "#fff"}
          strokeWidth={4}
          opacity={Math.min(1, split * 4 + (split > 0.05 ? 0 : 0))}
        />
      </svg>
      {f >= S.stems + 140 && (
        <div
          style={abs({
            left: 0,
            right: 0,
            top: P ? H - 250 : 948,
            textAlign: "center",
            display: P ? "flex" : "block",
            flexDirection: "column",
            gap: 8,
            fontSize: stems.labelSize > 60 ? 58 : 50,
            fontWeight: 700,
            letterSpacing: stems.labelSize > 60 ? 4 : 0.5,
            color: "#fff",
            opacity: Math.min(1, headline * 1.3),
            transform: `translateY(${(1 - headline) * 40}px)`,
          })}
        >
          {P ? (
            <>
              <span>{stems.headline[0]}</span>
              <span style={{ color: CORAL }}>{stems.headline[1]}</span>
            </>
          ) : (
            <>
              {stems.headline[0]}
              <span style={{ color: CORAL, margin: "0 22px" }}>·</span>
              {stems.headline[1]}
            </>
          )}
        </div>
      )}
    </AbsoluteFill>
  );
};

// ───────────────────────── 08 快剪：背景巨字 ─────────────────────────
export const MontageWords = () => {
  const f = useCurrentFrame();
  const { montage } = useCopy();
  const { H, P } = useStage();
  if (f < S.montage || f >= S.outro + 8) return null;
  const size = P ? montage.size * 0.66 : montage.size;
  const i = Math.min(7, Math.floor((f - S.montage) / 15));
  const start = S.montage + i * 15;
  const p = on(f, start, WHIP);
  const out = ease(f, S.outro - 4, S.outro + 8);
  return (
    <AbsoluteFill
      style={{
        fontFamily: FONT,
        alignItems: "center",
        justifyContent: "center",
        opacity: 1 - out,
      }}
    >
      {[2, 1, 0].map((echo) => (
        <div
          key={echo}
          style={abs({
            left: 0,
            right: 0,
            top: H / 2 - size * 0.575,
            textAlign: "center",
            fontSize: size,
            lineHeight: `${size * 1.15}px`,
            fontWeight: 900,
            letterSpacing: -10,
            color: echo === 0 ? "rgba(255,106,69,.12)" : "transparent",
            WebkitTextStroke: `${echo === 0 ? 3 : 2}px rgba(255,${echo === 0 ? 120 : 255},${echo === 0 ? 90 : 255},${echo === 0 ? 0.9 : 0.16 / echo})`,
            transform: `scale(${(1.35 - 0.35 * p) * (1 + echo * 0.18 * (1 - p * 0.5))}) rotate(${(i % 2 ? 1 : -1) * 3}deg)`,
            whiteSpace: "nowrap",
          })}
        >
          {montage.words[i]}
        </div>
      ))}
    </AbsoluteFill>
  );
};

// ───────────────────────── 09 片尾：字标 + 下载徽章 ─────────────────────────
export const Outro = () => {
  const f = useCurrentFrame();
  const lang = useLang();
  const { H, P } = useStage();
  if (f < S.outro + 20) return null;
  // 字标与徽章挂在图标下方（图标中心 = pose 的 y）
  const wordTop = H * (P ? 0.4 : 0.38) + 266;
  const word = "TuneSync";
  const badge = on(f, S.outro + 78, SOFT);
  return (
    <AbsoluteFill style={{ fontFamily: FONT }}>
      <div
        style={abs({
          left: 0,
          right: 0,
          top: wordTop,
          display: "flex",
          justifyContent: "center",
        })}
      >
        {word.split("").map((ch, i) => {
          const p = on(f, S.outro + 24 + i * 3, SNAP);
          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                fontSize: 112,
                fontWeight: 800,
                letterSpacing: -2,
                color: "#fff",
                opacity: Math.min(1, p * 1.4),
                transform: `translateY(${(1 - p) * 70}px)`,
                filter: `blur(${(1 - Math.min(1, p)) * 8}px)`,
              }}
            >
              {ch}
            </span>
          );
        })}
      </div>
      <div
        style={abs({
          left: 0,
          right: 0,
          top: wordTop + 170,
          display: "flex",
          justifyContent: "center",
          opacity: Math.min(1, badge * 1.3),
          transform: `translateY(${(1 - badge) * 30}px)`,
        })}
      >
        {lang === "zh" ? (
          <Img
            src={shared("app-store-download-zh-cn.svg")}
            style={{ height: 76 }}
          />
        ) : (
          // 与官网一致：纯文字按钮，不使用 Apple 官方徽章图形
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              height: 76,
              padding: "0 34px",
              borderRadius: 38,
              background: "#fff",
              color: "#0b0b0b",
              fontSize: 32,
              fontWeight: 700,
              letterSpacing: -0.2,
            }}
          >
            <svg
              width="30"
              height="30"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden
            >
              <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
            </svg>
            Available on the App Store
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
