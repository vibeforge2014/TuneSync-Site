import { at, BEAT, clamp01, lerp, LINES } from "./timeline";

/** 单行居中文案的字号与字位（全角字宽 = 字号），弹跳球要落在字上 */
export const centerLine = (P: boolean, W: number, H: number) => ({
  size: P ? 112 : 168,
  y: P ? H * 0.42 : H * 0.44,
  x: (i: number, n: number) => W / 2 + (i - (n - 1) / 2) * (P ? 112 : 168),
});

// 弹跳球：拍子永远准时，字晚了就能看见两者错开
const HOPS = LINES.filter((l) => l.id === "late" || l.id === "fixed").flatMap(
  (l) =>
    l.beats.flatMap((b, i) =>
      b === null ? [] : [{ f: at(l.ch, b), i, n: l.text.length }],
    ),
);
export const ballAt = (f: number, P: boolean, W: number, H: number) => {
  const line = centerLine(P, W, H);
  const rest = line.y - line.size * 0.78;
  const k = HOPS.findIndex((h) => h.f > f);
  if (k === 0) {
    const h = HOPS[0];
    return {
      x: line.x(h.i, h.n),
      y: rest - 150 * clamp01((h.f - f) / 20) ** 2,
    };
  }
  if (k < 0) {
    const h = HOPS[HOPS.length - 1];
    return { x: line.x(h.i, h.n), y: rest };
  }
  const a = HOPS[k - 1];
  const b = HOPS[k];
  // 两句之间的长间隔里，每半拍原地弹一下
  const long = b.f - a.f > BEAT;
  const step = BEAT / 2;
  const t = long ? ((f - a.f) % step) / step : (f - a.f) / (b.f - a.f);
  const xT = long ? clamp01((f - (b.f - step)) / step) : t;
  return {
    x: lerp(line.x(a.i, a.n), line.x(b.i, b.n), xT),
    y: rest - 4 * t * (1 - t) * (long ? 60 : 105),
  };
};
