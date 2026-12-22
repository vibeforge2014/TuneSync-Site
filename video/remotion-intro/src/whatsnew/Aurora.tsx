import { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { FPS, pulse, useStage } from "./timeline";

// App 的主题背景：MusicAuroraBackground.swift 浅色模式的 3×3 MeshGradient。
// 控制点、漂移公式、配色、不透明度和向下淡出的遮罩都与源码一致；
// 只有两处为视频调整：漂移快 3 倍（42 秒里看得出在流动），高度从 0.62 屏放到 0.95 屏。
const BASE = [0xf8, 0xf7, 0xf6];
const over = (hex: string, a: number) => {
  const c = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return c.map((v, i) => BASE[i] + (v - BASE[i]) * a);
};
export const ACCENT = "#e76f51";
const COLORS = [
  over("e76f51", 0.32),
  over("f4a261", 0.42),
  over("fad2b8", 0.55),
  over("fce6d8", 0.55),
  over("e76f51", 0.14),
  over("f7dfce", 0.45),
  BASE,
  BASE,
  BASE,
];
const points = (t: number): [number, number][] => {
  const d = (speed: number, amp: number, phase = 0) =>
    Math.sin(t * speed + phase) * amp;
  return [
    [0, 0],
    [0.5 + d(0.31, 0.18), 0],
    [1, 0],
    [0, 0.45 + d(0.27, 0.12, 1.1)],
    [0.5 + d(0.23, 0.22, 2.0), 0.48 + d(0.29, 0.16, 0.4)],
    [1, 0.4 + d(0.35, 0.14, 2.7)],
    [0, 1],
    [0.5 + d(0.21, 0.22, 1.7), 1],
    [1, 1],
  ];
};
// 过三个控制点的平滑插值（位置用抛物线，颜色用 smoothstep，对应 smoothsColors）
const curve = (a: number, b: number, c: number, u: number) =>
  u < 0.5
    ? a + (b - a) * 2 * u + (c - 2 * b + a) * u * (2 * u - 1)
    : b + (c - b) * (2 * u - 1) + (c - 2 * b + a) * (1 - u) * (1 - 2 * u);
const soft = (a: number, b: number, c: number, u: number) => {
  const k = u < 0.5 ? u * 2 : u * 2 - 1;
  const s = k * k * (3 - 2 * k);
  return u < 0.5 ? a + (b - a) * s : b + (c - b) * s;
};

const CW = 192;
const CH = 120;
const N = 40;
const draw = (ctx: CanvasRenderingContext2D, t: number) => {
  const p = points(t);
  const grid = (
    f: typeof curve,
    get: (i: number) => number,
    u: number,
    v: number,
  ) =>
    f(
      f(get(0), get(1), get(2), u),
      f(get(3), get(4), get(5), u),
      f(get(6), get(7), get(8), u),
      v,
    );
  ctx.fillStyle = `rgb(${BASE.join(",")})`;
  ctx.fillRect(0, 0, CW, CH);
  const pos = (u: number, v: number) => [
    grid(curve, (i) => p[i][0], u, v) * CW,
    grid(curve, (i) => p[i][1], u, v) * CH,
  ];
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const [u0, v0, u1, v1] = [i / N, j / N, (i + 1.6) / N, (j + 1.6) / N];
      const c = [0, 1, 2].map((k) =>
        grid(soft, (n) => COLORS[n][k], (i + 0.5) / N, (j + 0.5) / N),
      );
      ctx.fillStyle = `rgb(${c.join(" ")})`;
      ctx.beginPath();
      [pos(u0, v0), pos(u1, v0), pos(u1, v1), pos(u0, v1)].forEach(
        ([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)),
      );
      ctx.fill();
    }
};

export const Aurora = () => {
  const f = useCurrentFrame();
  const { W, H } = useStage();
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (ctx) draw(ctx, (f / FPS) * 3 + 4);
  }, [f]);
  // 与 App 下拉时一样，以顶部为锚点轻轻拉伸；这里由底鼓带动
  const stretch = 1 + 0.035 * pulse(f);
  return (
    <AbsoluteFill style={{ background: `rgb(${BASE.join(",")})` }}>
      <canvas
        ref={ref}
        width={CW}
        height={CH}
        style={{
          position: "absolute",
          left: -W * 0.03,
          top: -H * 0.03,
          width: W * 1.06,
          height: H * 0.98,
          transformOrigin: "50% 0",
          transform: `scale(${stretch})`,
          filter: `blur(${W / 90}px)`,
          WebkitMaskImage:
            "linear-gradient(180deg, #000 0%, rgba(0,0,0,.85) 35%, transparent 100%)",
        }}
      />
      {/* 极轻的噪点，避免大面积浅色渐变压缩后出现色带 */}
      <svg width={W} height={H} style={{ position: "absolute", opacity: 0.05 }}>
        <filter id="grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.9"
            numOctaves="1"
            seed={3}
          />
          <feColorMatrix values="0 0 0 0 .3  0 0 0 0 .2  0 0 0 0 .15  0 0 0 1.2 -.2" />
        </filter>
        <rect width={W} height={H} filter="url(#grain)" />
      </svg>
    </AbsoluteFill>
  );
};
