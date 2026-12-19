import { S, SNAP, SOFT, FLOAT, WHIP, sp, type SpringCfg } from "./timeline";

/**
 * 全片唯一的主体对象（App 图标 ⇄ iPhone）的姿态。
 * 每个关键帧只描述「目标」，实际值 = 起始值 + Σ(目标差 × 弹簧进度)，
 * 所以任意时刻都是连续的，镜头之间只改变姿态，不切换对象。
 */
export type Pose = {
  x: number; // 舞台横向位置（0-1）
  y: number; // 舞台纵向位置（0-1）
  s: number; // 缩放
  rx: number;
  ry: number;
  rz: number;
  m: number; // 形变：0 = App 图标，1 = iPhone
  e: number; // 分层爆炸：0-1
  wall: number; // 手机墙：0-1
  dim: number; // 退到背景：0-1
};

type Key = { f: number; cfg: SpringCfg } & Partial<Pose>;

const BASE: Pose = {
  x: 0.5,
  y: 0.5,
  s: 1,
  rx: 0,
  ry: 0,
  rz: 0,
  m: 0,
  e: 0,
  wall: 0,
  dim: 0,
};

const MONTAGE: Partial<Pose>[] = [
  { x: 0.5, s: 1.12, rz: -7, ry: 14, rx: 4 },
  { x: 0.5, s: 0.96, rz: 6, ry: -16, rx: -3 },
  { x: 0.5, s: 1.2, rz: -4, ry: 8, rx: 10 },
  { x: 0.5, s: 0.92, rz: 9, ry: -10, rx: 0 },
  { x: 0.5, s: 1.16, rz: -9, ry: 18, rx: 6 },
  { x: 0.5, s: 1.0, rz: 5, ry: -18, rx: -6 },
  { x: 0.5, s: 1.26, rz: -3, ry: 6, rx: 3 },
  { x: 0.5, s: 0.98, rz: 3, ry: -6, rx: 0 },
];

/** 竖屏（9:16）时整体放大，让手机占满更高的画面 */
export const PORTRAIT_SCALE = 1.3;

// 横竖屏共用同一套镜头，只有构图位置不同（P = 竖屏：文字在上、手机居中偏下）
const buildKeys = (P: boolean): Key[] => [
  // 01 图标展开成 App（像点开图标那样就地放大）
  { f: S.explode, cfg: { stiffness: 150, damping: 17 }, m: 1 },
  {
    f: S.explode + 36,
    cfg: SOFT,
    ry: -32,
    rx: 16,
    rz: -5,
    x: P ? 0.5 : 0.63,
    y: P ? 0.6 : 0.54,
  },
  // 02 分层爆炸
  { f: S.explode + 60, cfg: { stiffness: 80, damping: 15 }, e: 1 },
  // 角度保持不变，只缓慢推近，让纵深靠层间距表达
  { f: S.explode + 60, cfg: FLOAT, rx: 20, s: 1.06 },
  { f: S.explode + 120, cfg: { stiffness: 30, damping: 12 }, s: 1.14 },
  { f: S.explode + 204, cfg: SNAP, e: 0 },
  // 03 曲库来源
  {
    f: S.sources - 10,
    cfg: SOFT,
    rx: 4,
    ry: P ? -10 : -14,
    rz: 0,
    x: P ? 0.5 : 0.69,
    y: P ? 0.63 : 0.5,
    s: 1,
  },
  // 04 拉远：手机墙
  {
    f: S.wall,
    cfg: { stiffness: 70, damping: 16 },
    s: 0.44,
    rx: 28,
    ry: 0,
    rz: -12,
    x: 0.5,
    y: 0.5,
    wall: 1,
  },
  // 05 俯冲回到主手机
  {
    f: S.player - 60,
    cfg: { stiffness: 120, damping: 18 },
    s: 1.08,
    rx: 0,
    rz: 0,
    wall: 0,
  },
  // 06 推进歌词，再退到背景（y 让屏幕上的歌词区落在画面中央）
  { f: S.lyrics, cfg: SOFT, s: 2.5, y: P ? 0.715 : 0.79 },
  { f: S.lyrics + 36, cfg: FLOAT, s: 2.2, dim: 1 },
  // 07 拉出：人声分离（竖屏缩小，三台手机并排放得下）
  { f: S.stems - 8, cfg: SNAP, s: P ? 0.62 : 0.92, y: P ? 0.47 : 0.5, dim: 0 },
  // 08 录音棚：分开的两轨进到录音棚，手机侧到右边给 EQ 曲线让位
  {
    f: S.studio - 8,
    cfg: SOFT,
    x: P ? 0.5 : 0.71,
    y: P ? 0.66 : 0.52,
    s: P ? 0.86 : 1.02,
    rx: 4,
    ry: P ? 0 : -16,
    rz: 0,
  },
  { f: S.studio + 120, cfg: FLOAT, ry: P ? 0 : -9, s: P ? 0.88 : 1.06 },
  // 09 识曲：手机往后退半步，标签卡从屏幕里浮出
  {
    f: S.recognize - 10,
    cfg: SNAP,
    x: P ? 0.5 : 0.73,
    y: P ? 0.75 : 0.5,
    s: P ? 0.74 : 0.94,
    rx: 6,
    ry: P ? 0 : -24,
    dim: P ? 0.6 : 0.25,
  },
  // 10 快剪：每个八分音符换一个姿态
  ...MONTAGE.map((p, i) => ({
    f: S.montage + i * 15,
    cfg: WHIP,
    ...p,
    ...(i === 0 ? { y: 0.5, dim: 0 } : {}),
  })),
  // 11 收回成图标
  {
    f: S.outro,
    cfg: { stiffness: 190, damping: 19 },
    m: 0,
    s: 1,
    rx: 0,
    ry: 0,
    rz: 0,
    x: 0.5,
    y: P ? 0.4 : 0.38,
  },
];

const KEYS = { landscape: buildKeys(false), portrait: buildKeys(true) };

const PROPS = Object.keys(BASE) as (keyof Pose)[];

export const poseAt = (f: number, portrait = false): Pose => {
  const out = { ...BASE };
  const target = { ...BASE };
  for (const key of portrait ? KEYS.portrait : KEYS.landscape) {
    const prog = f >= key.f ? sp(f, key.f, key.cfg) : 0;
    for (const p of PROPS) {
      const v = key[p];
      if (v === undefined) continue;
      out[p] += (v - target[p]) * prog;
      target[p] = v;
    }
  }
  // 爆炸 / 手机墙 / 退景只允许单向：弹簧回弹到负值会把背板推到屏幕前面
  out.e = Math.max(0, out.e);
  out.wall = Math.max(0, out.wall);
  out.dim = Math.max(0, out.dim);
  return out;
};

// 设备几何（舞台像素，scale = 1 时）
export const ICON = 220;
export const PHONE_H = 784;
export const PHONE_W = ((PHONE_H - 24) * 1206) / 2622 + 24;

export const deviceSize = (m: number) => {
  const k = Math.min(1, Math.max(0, m));
  const w = ICON + (PHONE_W - ICON) * k;
  const h = ICON + (PHONE_H - ICON) * k;
  const bezel = 12 * k;
  const radius = 50 + (62 - 50) * k;
  return {
    w,
    h,
    bezel,
    radius,
    sw: w - 2 * bezel,
    sh: h - 2 * bezel,
    sr: radius - bezel,
  };
};
