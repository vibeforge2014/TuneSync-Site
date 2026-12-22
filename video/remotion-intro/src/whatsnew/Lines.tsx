import { useCurrentFrame } from "remotion";
import { ACCENT } from "./Aurora";
import { centerLine } from "./ball";
import {
  at,
  BEAT,
  clamp01,
  LAG,
  type Line,
  LINES,
  ramp,
  SNAP,
  SOFT,
  sp,
  tokens,
  useStage,
} from "./timeline";

// 文案就是歌词：每个字在自己的那一拍被点亮，与配乐旋律一字一音。
export const INK = "#1c1816";
export const SUB = "rgba(28,24,22,.66)";
const CENTER = new Set(["late", "fixed", "versions", "album", "final"]);

/** 每个字的点亮进度 0…1 */
export const lit = (l: Line, i: number, f: number): number => {
  const b = l.beats[i];
  // 标点跟着前一个字
  if (b === null) {
    let j = i - 1;
    while (j > 0 && l.beats[j] === null) j--;
    return lit(l, j, f) >= 1 ? 1 : 0;
  }
  const next = l.beats.slice(i + 1).find((v) => v !== null) ?? l.end;
  const start = at(l.ch, b) + (l.lag ? LAG : 0);
  return clamp01((f - start) / Math.min(BEAT * 0.8, (next - b) * BEAT));
};

const Glyph = ({ ch, p, size }: { ch: string; p: number; size: number }) => {
  const edge = p * 130 - 15;
  return (
    <span
      style={{
        display: "inline-block",
        width: ch.length > 1 ? undefined : size,
        letterSpacing: ch.length > 1 ? -size * 0.02 : undefined,
        textAlign: "center",
        position: "relative",
        transform: `translateY(${-size * 0.05 * Math.sin(Math.min(1, p) * Math.PI * 0.5)}px)`,
      }}
    >
      <span style={{ color: "rgba(28,24,22,.24)" }}>{ch}</span>
      {p > 0 && (
        <span
          style={{
            position: "absolute",
            inset: 0,
            color: INK,
            WebkitMaskImage:
              p >= 1
                ? undefined
                : `linear-gradient(90deg, #000 ${edge}%, transparent ${edge + 22}%)`,
          }}
        >
          {ch}
        </span>
      )}
    </span>
  );
};

export const NewTag = () => (
  <span
    style={{
      display: "inline-block",
      marginRight: "0.45em",
      padding: "0 0.42em",
      borderRadius: "0.4em",
      background: ACCENT,
      color: "#fff",
      fontSize: "0.8em",
      fontWeight: 700,
      lineHeight: 1.5,
      verticalAlign: "0.06em",
    }}
  >
    新
  </span>
);

const LineView = ({ l }: { l: Line }) => {
  const f = useCurrentFrame();
  const { W, H, P } = useStage();
  const inF = at(l.ch, l.in) - 8;
  const outF = at(l.ch, l.out) - 14;
  if (f < inF || f > outF + 40) return null;
  const center = CENTER.has(l.id);
  const c = centerLine(P, W, H);
  const album = l.ch === "album";
  const final = l.id === "final";
  const chars = tokens(l.text);
  // 左侧版式在逗号后换行
  const cut = center ? -1 : (l.br ?? chars.indexOf("，") + 1);
  const rows: [string, number][][] = [];
  chars.forEach((ch, i) => {
    if (i === 0 || i === cut) rows.push([]);
    rows[rows.length - 1].push([ch, i]);
  });
  const filled = rows.filter((r) => r.length);
  const size = final ? c.size * 1.3 : center ? c.size : P ? 158 : 150;
  const y = album
    ? H * (P ? 0.17 : 0.15)
    : center
      ? c.y
      : P
        ? H * 0.12
        : H * 0.5 - (filled.length * size * 1.24) / 2 - 40;
  const subP = sp(f, at(l.ch, l.in + 0.6), SOFT);
  const out = ramp(f, outF, outF + 14);
  return (
    <div
      style={{
        position: "absolute",
        left: center ? 0 : P ? 78 : 116,
        right: 0,
        top: center && !album ? y - size * 0.62 : y,
        textAlign: center ? "center" : "left",
        opacity: 1 - out,
        filter: out > 0.01 ? `blur(${out * 16}px)` : undefined,
        transform: `translateY(${-out * 90}px)`,
      }}
    >
      {filled.map((row, r) => {
        const p = sp(f, inF + r * 5, SNAP);
        return (
          <div
            key={r}
            style={{
              fontSize: size,
              lineHeight: 1.24,
              fontWeight: 600,
              whiteSpace: "nowrap",
              opacity: clamp01(p),
              transform: `translateY(${(1 - p) * 80}px)`,
              filter: p < 0.97 ? `blur(${(1 - clamp01(p)) * 14}px)` : undefined,
            }}
          >
            {row.map(([ch, i]) => (
              <Glyph key={i} ch={ch} p={lit(l, i, f)} size={size} />
            ))}
          </div>
        );
      })}
      {l.sub && !album && (
        <div
          style={{
            marginTop: center ? (P ? 250 : 230) : 26,
            fontSize: P ? 40 : 36,
            fontWeight: 500,
            color: SUB,
            opacity: clamp01(subP),
            transform: `translateY(${(1 - subP) * 24}px)`,
          }}
        >
          {l.isNew && <NewTag />}
          {l.sub}
        </div>
      )}
    </div>
  );
};

export const Lines = () => (
  <>
    {LINES.map((l) => (
      <LineView key={l.id} l={l} />
    ))}
  </>
);
