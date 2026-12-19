import { Easing, interpolate, spring } from "remotion";

// 120 BPM @ 60fps：1 拍 = 30 帧，1 小节 = 120 帧。与 scripts/showreel-music.swift 对齐。
export const FPS = 60;
export const BEAT = 30;
export const BAR = 120;
export const DURATION = 20 * BAR + 2 * FPS; // 42s

export const at = (bar: number, beat = 0) => bar * BAR + beat * BEAT;

export const S = {
  open: at(0),
  explode: at(2),
  sources: at(4),
  wall: at(6),
  player: at(8),
  lyrics: at(10),
  stems: at(12),
  studio: at(14),
  recognize: at(16),
  montage: at(18),
  outro: at(19),
} as const;

// 鼓组开关（与配乐一致），用来驱动底鼓脉冲
const drumsOn = (f: number) => {
  const p = f / BAR;
  if (p >= 1 && p < 2) return true; // 片头心跳
  if (p < 2 || p >= 19) return false;
  if (p >= 11.875 && p < 12) return false;
  if (p >= 15.875 && p < 16) return false;
  if (p >= 12 && p < 12.5) return false;
  return true;
};

/** 底鼓脉冲：每拍起点为 1，指数衰减 */
export const kick = (f: number, decay = 5) => {
  if (!drumsOn(f)) return 0;
  const phase = (f % BEAT) / BEAT;
  return Math.exp(-decay * phase);
};

/** 冲击音脉冲（大段落起点） */
const IMPACTS = [at(2), at(8), at(12), at(13), at(14), at(16), at(19)];
export const impact = (f: number, decay = 2.2) => {
  let v = 0;
  for (const i of IMPACTS) {
    if (f >= i) v = Math.max(v, Math.exp(-decay * ((f - i) / FPS)));
  }
  return v;
};

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export const ease = (
  f: number,
  start: number,
  end: number,
  curve: (t: number) => number = Easing.bezier(0.22, 1, 0.36, 1),
) =>
  interpolate(f, [start, end], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: curve,
  });

export const easeIn = (f: number, start: number, end: number) =>
  ease(f, start, end, Easing.bezier(0.55, 0, 0.9, 0.4));

export const easeInOut = (f: number, start: number, end: number) =>
  ease(f, start, end, Easing.bezier(0.65, 0, 0.35, 1));

export type SpringCfg = { stiffness: number; damping: number; mass?: number };
export const SOFT: SpringCfg = { stiffness: 110, damping: 17 };
export const SNAP: SpringCfg = { stiffness: 260, damping: 21 };
export const WHIP: SpringCfg = { stiffness: 420, damping: 26 };
export const FLOAT: SpringCfg = { stiffness: 60, damping: 14 };

export const sp = (f: number, start: number, cfg: SpringCfg = SOFT) =>
  spring({
    frame: f - start,
    fps: FPS,
    config: {
      mass: cfg.mass ?? 1,
      stiffness: cfg.stiffness,
      damping: cfg.damping,
    },
  });

/** 确定性伪随机 */
export const rand = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
