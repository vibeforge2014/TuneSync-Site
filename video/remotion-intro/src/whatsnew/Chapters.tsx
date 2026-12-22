import {
  AbsoluteFill,
  Easing,
  Img,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { AlbumArt } from "../showreel/Covers";
import { ARTIST_H, ArtistPage } from "./ArtistPage";
import {
  Device,
  type LayoutName,
  LAYOUTS,
  Player,
  playerLayout,
  Sym,
} from "./Player";
import {
  at,
  BEAT,
  clamp01,
  FPS,
  lerp,
  LINES,
  ramp,
  SNAP,
  SOFT,
  sp,
  TAPS,
  useStage,
} from "./timeline";
import { ACCENT } from "./Aurora";
import { ballAt, centerLine } from "./ball";
import { INK, NewTag, SUB } from "./Lines";

const MONO = '"SF Mono", ui-monospace, Menlo, monospace';

// ───────── 开场：图标像 App 启动时那样微倾落平，字标接着出现 ─────────
export const Opening = () => {
  const f = useCurrentFrame();
  const { W, H, P } = useStage();
  if (f > at("dav") + 4) return null;
  const p = sp(f, 8, { stiffness: 80, damping: 14 });
  const lift = sp(f, at("open", 2) - 10, { stiffness: 120, damping: 18 });
  const v = sp(f, at("open", 3.9), SNAP);
  const out = ramp(
    f,
    at("dav") - 24,
    at("dav"),
    Easing.bezier(0.6, 0, 0.9, 0.5),
  );
  const icon = lerp(P ? 380 : 340, P ? 270 : 220, lift);
  const y = H * lerp(0.5, P ? 0.36 : 0.27, lift);
  const size = P ? 208 : 250;
  return (
    <AbsoluteFill
      style={{
        opacity: 1 - out,
        filter: out > 0.01 ? `blur(${out * 18}px)` : undefined,
        transform: `translateY(${-out * 120}px)`,
        perspective: 1600,
      }}
    >
      <Img
        src={staticFile("whatsnew/icon.png")}
        style={{
          position: "absolute",
          left: W / 2 - icon / 2,
          top: y - icon / 2,
          width: icon,
          height: icon,
          borderRadius: icon * 0.225,
          opacity: clamp01(p * 1.6),
          filter: p < 0.98 ? `blur(${(1 - clamp01(p)) * 22}px)` : undefined,
          transform: `scale(${0.8 + 0.2 * p}) rotateX(${(1 - p) * 26}deg) rotateY(${(1 - p) * -18}deg)`,
          boxShadow:
            "0 40px 80px rgba(231,111,81,.34), 0 10px 22px rgba(120,34,16,.18)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          width: W,
          top: H * (P ? 0.46 : 0.42),
          textAlign: "center",
          fontSize: size,
          fontWeight: 800,
          letterSpacing: -size * 0.035,
          lineHeight: 1.1,
          color: INK,
        }}
      >
        {[..."TuneSync"].map((ch, i) => {
          const q = sp(f, at("open", 2) + i * 4.5, SNAP);
          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                opacity: clamp01(q * 1.3),
                transform: `translateY(${(1 - q) * 110}px)`,
                filter:
                  q < 0.97 ? `blur(${(1 - clamp01(q)) * 12}px)` : undefined,
              }}
            >
              {ch}
            </span>
          );
        })}
      </div>
      <div
        style={{
          position: "absolute",
          left: 0,
          width: W,
          top: H * (P ? 0.6 : 0.72),
          textAlign: "center",
          fontSize: P ? 72 : 70,
          fontWeight: 600,
          color: ACCENT,
          opacity: clamp01(v),
          transform: `translateY(${(1 - v) * 50}px)`,
        }}
      >
        你的音乐库，连上就听
      </div>
    </AbsoluteFill>
  );
};

export const demo = (P: boolean, W: number, H: number) =>
  P ? { x: W * 0.5, y: H * 0.71 } : { x: W * 0.735, y: H * 0.5 };

// ───────── 1 逐字歌词 ─────────
export const Words = () => {
  const f = useCurrentFrame();
  const { W, H, P } = useStage();
  const s = at("words");
  if (f < s - 20 || f > at("offset") + 20) return null;
  const p = sp(f, s - 14, SOFT);
  const out = ramp(
    f,
    at("offset") - 20,
    at("offset") + 8,
    Easing.bezier(0.6, 0, 0.9, 0.5),
  );
  const d = demo(P, W, H);
  const b = (f - s) / BEAT;
  // 手机里每句唱 2.4 拍
  const starts = [0.6, 3.3, 6];
  const cur =
    2 +
    starts.slice(1).reduce((v, t) => v + sp(f, s + (t - 0.45) * BEAT, SOFT), 0);
  const idx = starts.filter((t) => b >= t - 0.4).length - 1;
  const sweep = clamp01((b - starts[Math.max(0, idx)]) / 2.2);
  const { w, h, radius } = LAYOUTS.phone;
  return (
    <Device
      w={w}
      h={h}
      radius={radius}
      scale={P ? 1.36 : 1.3}
      cx={d.x}
      cy={d.y + (P ? 66 : 120) + (1 - p + out) * H * 0.95}
      rot={(1 - p) * 9 - out * 5}
    >
      <Player
        a="phone"
        b="phone"
        t={0}
        clock={{ cur, sweep }}
        seconds={30 + (f - s) / FPS}
      />
    </Device>
  );
};

// ───────── 2 时间偏移：歌词时间胶囊（LyricsTimingAdjuster） ─────────
export const Offset = () => {
  const f = useCurrentFrame();
  const { W, H, P } = useStage();
  const s = at("offset");
  if (f < s || f > at("vocal") + 10) return null;
  const p = sp(f, s + BEAT, SNAP) - ramp(f, at("vocal") - 16, at("vocal") + 4);
  const taps = TAPS.filter((t) => f >= t).length;
  const last = TAPS[taps - 1] ?? -99;
  const press = taps ? Math.exp(-(f - last) / 5) : 0;
  const c = centerLine(P, W, H);
  const y = c.y + c.size * 1.35;
  const k = P ? 2.3 : 2.1;
  const slide = taps ? 1 - sp(f, last, { stiffness: 420, damping: 30 }) : 0;
  const ball = ballAt(f, P, W, H);
  const R = P ? 26 : 30;
  const label = (n: number) => (n === 0 ? "0.0s" : `−0.${n}s`);
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: ball.x - R,
          top: ball.y - R,
          width: R * 2,
          height: R * 2,
          borderRadius: R,
          background: ACCENT,
          boxShadow: "0 14px 30px rgba(231,111,81,.45)",
          opacity:
            clamp01(sp(f, s, SNAP)) *
            clamp01(p + 1) *
            (1 - ramp(f, at("vocal") - 16, at("vocal") - 2)),
        }}
      />
      <div
        style={{
          position: "absolute",
          left: W / 2 - 124,
          top: y - 26,
          width: 248,
          height: 52,
          transform: `scale(${k * (0.7 + 0.3 * p)})`,
          opacity: clamp01(p),
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: 26,
            background: "rgba(48,33,27,.94)",
            boxShadow:
              "inset 0 0 0 .75px rgba(255,255,255,.2), 0 14px 30px rgba(0,0,0,.28)",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 4,
            top: 4,
            width: 44,
            height: 44,
            borderRadius: 22,
            background: `rgba(255,255,255,${0.34 * press})`,
            transform: `scale(${1 - 0.1 * press})`,
          }}
        >
          <Sym n="minus" x={22} y={22} s={18} />
        </div>
        <div
          style={{
            position: "absolute",
            left: 50,
            width: 82,
            top: 0,
            height: 52,
            overflow: "hidden",
            fontSize: 18,
            fontWeight: 600,
            color: "#fff",
            fontVariantNumeric: "tabular-nums",
            textAlign: "center",
            lineHeight: "52px",
          }}
        >
          <div
            style={{
              transform: `translateY(${slide * 24}px)`,
              opacity: (taps ? 1 : 0.6) * (1 - slide * 0.8),
            }}
          >
            {label(taps)}
          </div>
        </div>
        <Sym n="plus" x={154} y={26} s={18} />
        <div
          style={{
            position: "absolute",
            left: 184,
            top: 15,
            width: 1,
            height: 22,
            background: "rgba(255,255,255,.22)",
          }}
        />
        <Sym n="checkmark" x={216} y={26} s={18} />
      </div>
    </>
  );
};

// ───────── 3 识别：主题色圆钮听 10 秒，认出来就展开成封面 ─────────
const spot = (P: boolean, W: number, H: number) =>
  P
    ? { x: W * 0.5, y: H * 0.57, r: 170, size: 620 }
    : { x: W * 0.735, y: H * 0.45, r: 128, size: 470 };
export const Recognize = () => {
  const f = useCurrentFrame();
  const { W, H, P } = useStage();
  const s = at("name");
  const hit = at("name", 4);
  if (f < s - 8 || f > at("album")) return null;
  const { x, y, r, size } = spot(P, W, H);
  const inP = sp(f, s - 8, SNAP);
  const got = sp(f, hit, { stiffness: 150, damping: 18 });
  const g = clamp01(got);
  const out = ramp(f, at("album") - 18, at("album") - 2);
  const scan = clamp01((f - s - BEAT * 0.5) / (BEAT * 3.4));
  const N = 96;
  const w = lerp(r * 2, size, got);
  const a = clamp01(sp(f, s + 10)) * (1 - ramp(f, hit - 4, hit + 6));
  const b = sp(f, hit + 6, SNAP);
  const cap = {
    position: "absolute",
    left: x - 400,
    width: 800,
    textAlign: "center",
    color: INK,
  } as const;
  return (
    <AbsoluteFill
      style={{
        opacity: 1 - out,
        transform: `translateY(${-out * 80}px)`,
        filter: out > 0.01 ? `blur(${out * 14}px)` : undefined,
      }}
    >
      {f < hit &&
        [0.5, 1.5, 2.5].map((t0) => {
          const q = (f - s - t0 * BEAT) / (BEAT * 2.2);
          if (q <= 0 || q >= 1) return null;
          const R = r * (1.1 + q * 2.4);
          return (
            <div
              key={t0}
              style={{
                position: "absolute",
                left: x - R,
                top: y - R,
                width: R * 2,
                height: R * 2,
                borderRadius: "50%",
                border: `3px solid rgba(28,24,22,${0.22 * (1 - q)})`,
              }}
            />
          );
        })}
      <svg
        width={W}
        height={H}
        style={{
          position: "absolute",
          inset: 0,
          opacity: clamp01(inP) * (1 - clamp01(got * 2)),
        }}
      >
        {Array.from({ length: N }, (_, i) => {
          const an = (i / N) * Math.PI * 2 - Math.PI / 2;
          const amp =
            0.25 + 0.75 * Math.abs(Math.sin(i * 0.61) * Math.cos(i * 0.23 + 1));
          const on = i / N < scan;
          const live = on ? 0.75 + 0.25 * Math.sin(f * 0.35 + i) : 0.45;
          const r0 = r * 1.18;
          const r1 = r0 + r * 0.55 * amp * live;
          return (
            <line
              key={i}
              x1={x + Math.cos(an) * r0}
              y1={y + Math.sin(an) * r0}
              x2={x + Math.cos(an) * r1}
              y2={y + Math.sin(an) * r1}
              stroke={on ? ACCENT : "rgba(28,24,22,.2)"}
              strokeWidth={P ? 6 : 5}
              strokeLinecap="round"
            />
          );
        })}
      </svg>
      <div
        style={{
          position: "absolute",
          left: x - w / 2,
          top: y - w / 2,
          width: w,
          height: w,
          borderRadius: lerp(w / 2, size * 0.055, g),
          overflow: "hidden",
          background: ACCENT,
          transform: `scale(${inP})`,
          boxShadow: `0 34px 70px rgba(120,50,30,${0.3})`,
        }}
      >
        <Sym
          n="waveform"
          x={w / 2}
          y={w / 2}
          s={r * 0.95}
          o={1 - clamp01(got * 3)}
        />
        <div
          style={{ position: "absolute", inset: 0, opacity: clamp01(got * 2) }}
        >
          <AlbumArt index={0} size={w} />
        </div>
      </div>
      <div
        style={{
          ...cap,
          top: y + r * 2.05,
          fontFamily: MONO,
          fontSize: P ? 44 : 38,
          opacity: a * 0.7,
        }}
      >
        Track 07.flac
      </div>
      <div
        style={{
          ...cap,
          top: y + size / 2 + 34,
          opacity: clamp01(b),
          transform: `translateY(${(1 - b) * 40}px)`,
        }}
      >
        <span style={{ fontSize: P ? 68 : 56, fontWeight: 700 }}>晚风</span>
        <span style={{ fontSize: P ? 42 : 36, marginLeft: 22, opacity: 0.66 }}>
          顾遥
        </span>
      </div>
    </AbsoluteFill>
  );
};

// ───────── 4 发行版本：五个候选，只有原版专辑留下 ─────────
const VERSIONS = [
  { name: "精选集", filter: "sepia(.7) saturate(1.7) hue-rotate(-12deg)" },
  { name: "现场版", filter: "grayscale(1) contrast(1.25)" },
  { name: "原版专辑", filter: "none" },
  { name: "群星合辑", filter: "hue-rotate(150deg) saturate(1.3)" },
  { name: "单曲", filter: "hue-rotate(225deg) saturate(1.2) brightness(1.1)" },
];
export const Album = () => {
  const f = useCurrentFrame();
  const { W, H, P } = useStage();
  const s = at("album");
  const pick = at("album", 4);
  if (f < s - 10 || f > at("words") + 14) return null;
  const size = P ? 270 : 270;
  const big = P ? 640 : 430;
  const out = ramp(
    f,
    at("words") - 20,
    at("words") + 6,
    Easing.bezier(0.6, 0, 0.9, 0.5),
  );
  return (
    <>
      {VERSIONS.map((v, i) => {
        const right = i === 2;
        const p = sp(f, s + (0.25 + i * 0.25) * BEAT - 6, SNAP);
        const g = sp(
          f,
          pick - (right ? 4 : 0) + (right ? 0 : Math.abs(i - 2) * 3),
          right ? SOFT : { stiffness: 60, damping: 16 },
        );
        const x0 = P
          ? W / 2 + [-1, 1, 0, -1, 1][i] * (i === 2 ? 0 : 200)
          : W / 2 + (i - 2) * (size + 48);
        const y0 = P ? H * [0.36, 0.36, 0.56, 0.76, 0.76][i] : H * 0.6;
        const x = right ? lerp(x0, W / 2, g) : x0;
        const y =
          (right ? lerp(y0, H * (P ? 0.56 : 0.6), g) : y0 + g * H * 0.75) +
          (1 - p) * 260 +
          out * H * 0.8;
        const w = right ? lerp(size, big, g) : size;
        // 逐个比对的扫描光
        const look = Math.exp(
          -(((f - s) / BEAT - (1.75 + i * 0.42)) ** 2) / 0.05,
        );
        return (
          <div
            key={v.name}
            style={{
              position: "absolute",
              left: x - w / 2,
              top: y - w / 2,
              width: w,
              opacity: clamp01(p * 1.5),
              transform: `rotate(${right ? 0 : g * (i - 2) * 9}deg) scale(${1 + 0.05 * look})`,
            }}
          >
            <div
              style={{
                width: w,
                height: w,
                borderRadius: w * 0.05,
                overflow: "hidden",
                boxShadow: `0 0 0 ${5 * look}px rgba(231,111,81,.95), 0 30px 60px rgba(120,50,30,.28)`,
              }}
            >
              <div style={{ filter: v.filter, width: w, height: w }}>
                <AlbumArt index={0} size={w} />
              </div>
            </div>
            <div
              style={{
                position: "absolute",
                left: -80,
                right: -80,
                top: w + 18,
                textAlign: "center",
                fontSize: right ? lerp(32, P ? 52 : 44, g) : 32,
                fontWeight: 600,
                color: INK,
                opacity: right ? 1 - out : 0.85,
              }}
            >
              {v.name}
            </div>
          </div>
        );
      })}
    </>
  );
};

export const AlbumCaption = () => {
  const f = useCurrentFrame();
  const { W, H, P } = useStage();
  const pick = at("album", 4);
  if (f < pick || f > at("words")) return null;
  const big = P ? 640 : 430;
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        width: W,
        top: H * (P ? 0.56 : 0.6) + big / 2 + (P ? 108 : 92),
        textAlign: "center",
        fontSize: P ? 40 : 36,
        fontWeight: 500,
        color: SUB,
        opacity:
          clamp01(sp(f, pick + 18)) *
          (1 - ramp(f, at("words") - 20, at("words") - 6)),
      }}
    >
      <NewTag />
      {LINES.find((l) => l.id === "album")?.sub}
    </div>
  );
};

// ───────── 5 歌手页 ─────────
export const Artist = () => {
  const f = useCurrentFrame();
  const { W, H, P } = useStage();
  const s = at("artist");
  // 之后由 Screens 接管同一台手机
  if (f < s - 14 || f >= at("screen") - 14) return null;
  const p = sp(f, s - 10, SOFT);
  const d = demo(P, W, H);
  const end = ARTIST_H - 874;
  // 先轻轻一推露出标题收进顶栏，再一滑到底
  const nudge = ramp(f, s + BEAT * 0.4, s + BEAT * 1) * 250;
  const fling = ramp(
    f,
    s + BEAT * 1.1,
    s + BEAT * 3.6,
    Easing.bezier(0.4, 0, 0.3, 1),
  );
  const scroll = nudge + fling * (end - 250);
  const { w, h, radius } = LAYOUTS.phone;
  return (
    <Device
      w={w}
      h={h}
      radius={radius}
      scale={P ? 1.2 : 1.1}
      cx={d.x}
      cy={d.y + (1 - p) * H}
      rot={(1 - p) * -8}
    >
      <ArtistPage scroll={scroll} spin={f * 0.4} />
    </Device>
  );
};

// ───────── 6 展开、旋转、iPad：同一个播放器连续换布局 ─────────
const STEPS: { f: number; to: LayoutName }[] = [
  { f: at("screen", 2) - 6, to: "duoWide" },
  { f: at("screen", 5) - 6, to: "duoTall" },
  { f: at("screen", 8) - 6, to: "pad" },
];
const SCALE: Record<LayoutName, [number, number]> = {
  phone: [1.06, 1.2],
  duoWide: [1.0, 1.02],
  duoTall: [0.98, 1.04],
  pad: [0.75, 0.73],
};
export const Screens = () => {
  const f = useCurrentFrame();
  const { W, H, P } = useStage();
  const s = at("screen");
  if (f < s - 14 || f > at("outro") + 20) return null;
  const n = STEPS.filter((k) => f >= k.f).length;
  const a = n ? (n > 1 ? STEPS[n - 2].to : "phone") : "phone";
  const b = n ? STEPS[n - 1].to : "phone";
  const start = n ? STEPS[n - 1].f : 0;
  const t = n ? sp(f, start, { stiffness: 105, damping: 17 }) : 0;
  const inP = sp(f, s - 14, SOFT);
  const swap = ramp(f, s - 12, s + 8);
  const out = ramp(
    f,
    at("outro") - 30,
    at("outro") - 2,
    Easing.bezier(0.6, 0, 0.9, 0.5),
  );
  const L = playerLayout(a, b, t);
  const i = P ? 1 : 0;
  const from = demo(P, W, H);
  const scale =
    lerp(SCALE[a][i], SCALE[b][i], t) * (P ? 1 : lerp(1.1 / 1.06, 1, inP));
  const cx = P
    ? W / 2
    : lerp(from.x, lerp(0.69, b === "pad" ? 0.7 : 0.69, t) * W, inP);
  const cy = P ? lerp(from.y, H * 0.69, inP) : H * 0.5;
  const kick = n ? Math.sin(clamp01(t) * Math.PI) : 0;
  const beat = (f - s) / BEAT;
  const lineAt = [0.5, 4.5, 8.5];
  const cur =
    3 +
    lineAt.slice(1).reduce((v, x) => v + sp(f, s + (x - 0.5) * BEAT, SOFT), 0);
  const li = Math.max(0, lineAt.filter((x) => beat >= x - 0.45).length - 1);
  return (
    <Device
      w={L.w}
      h={L.h}
      radius={L.radius}
      scale={scale}
      cx={cx}
      cy={cy + out * H}
      rot={n === 2 ? kick * -7 : 0}
      crease={n === 1 ? kick : 0}
    >
      <Player
        a={a}
        b={b}
        t={t}
        clock={{ cur, sweep: clamp01((beat - lineAt[li]) / 3) }}
        seconds={45 + (f - s) / FPS}
      />
      {swap < 1 && (
        <AbsoluteFill style={{ opacity: 1 - swap }}>
          <ArtistPage scroll={ARTIST_H - 874} spin={0} />
        </AbsoluteFill>
      )}
    </Device>
  );
};

// ───────── 收尾：图标落定 ─────────
export const Outro = () => {
  const f = useCurrentFrame();
  const { W, H, P } = useStage();
  const s = at("outro", 4);
  if (f < s) return null;
  const p = sp(f, s, { stiffness: 170, damping: 17 });
  const size = P ? 330 : 270;
  const y = H * (P ? 0.38 : 0.34);
  const w = sp(f, s + 10, SNAP);
  const badge = sp(f, s + 28, SNAP);
  const row = (q: number, top: number) =>
    ({
      position: "absolute",
      left: 0,
      width: W,
      top,
      textAlign: "center",
      color: INK,
      opacity: clamp01(q),
      transform: `translateY(${(1 - q) * 46}px)`,
    }) as const;
  const base = y + (P ? 165 : 135);
  return (
    <AbsoluteFill>
      <Img
        src={staticFile("whatsnew/icon.png")}
        style={{
          position: "absolute",
          left: W / 2 - size / 2,
          top: y - size / 2,
          width: size,
          height: size,
          borderRadius: size * 0.225,
          transform: `scale(${0.7 + 0.3 * p}) rotate(${(1 - p) * -8}deg)`,
          opacity: clamp01(p * 2.2),
          boxShadow:
            "0 40px 80px rgba(231,111,81,.34), 0 10px 22px rgba(120,34,16,.18)",
        }}
      />
      <div
        style={{
          ...row(w, base + 36),
          fontSize: P ? 150 : 128,
          fontWeight: 800,
          letterSpacing: -4,
          lineHeight: 1.15,
        }}
      >
        TuneSync
      </div>
      <div style={row(badge, base + (P ? 256 : 222))}>
        <Img
          src={staticFile("whatsnew/app-store-download-zh-cn.svg")}
          style={{ height: P ? 104 : 82 }}
        />
      </div>
    </AbsoluteFill>
  );
};
