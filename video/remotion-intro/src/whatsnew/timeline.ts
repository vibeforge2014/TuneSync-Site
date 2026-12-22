import { Easing, interpolate, spring, useVideoConfig } from "remotion";
import score from "./score.json";

// 100 BPM @ 60fps：1 拍 = 36 帧。节拍、文案与配乐共用 score.json。
export const FPS = 60;
export const BEAT = (60 / score.bpm) * FPS;
export const DURATION = Math.round(score.bars * 4 * BEAT + score.tail * FPS);
export type Chapter = keyof typeof score.chapters;
/** 章节内第 n 拍对应的帧 */
export const at = (ch: Chapter, beat = 0) =>
  (score.chapters[ch] * 4 + beat) * BEAT;
export const LAG = score.lag * FPS;
export const TAPS = score.taps.map((b) => at("offset", b));

export type Line = {
  id: string;
  ch: Chapter;
  in: number;
  out: number;
  text: string;
  beats: (number | null)[];
  end: number;
  sub?: string;
  lag?: boolean;
  /** 1.0.33 的新功能，副标题前加「新」标 */
  isNew?: boolean;
  /** 左侧版式的换行位置；默认在逗号后 */
  br?: number;
};
/** 文案切分：汉字和标点一字一格，拉丁单词整体算一格 */
export const tokens = (s: string): string[] =>
  s.match(/[A-Za-z0-9]+|[^A-Za-z0-9]/gu) ?? [];
export const LINES = score.lines as unknown as Line[];

export type Cfg = { stiffness: number; damping: number };
export const SOFT: Cfg = { stiffness: 90, damping: 17 };
export const SNAP: Cfg = { stiffness: 240, damping: 20 };
export const SLOW: Cfg = { stiffness: 34, damping: 12 };

/** 从 start 帧开始的弹簧进度；之前为 0 */
export const sp = (f: number, start: number, config: Cfg = SOFT) =>
  f < start ? 0 : spring({ frame: f - start, fps: FPS, config });

export const ramp = (
  f: number,
  a: number,
  b: number,
  easing: (t: number) => number = Easing.bezier(0.33, 0, 0.2, 1),
) =>
  interpolate(f, [a, b], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing,
  });

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** 底鼓脉冲：鼓组响的段落里每两拍一次 */
export const pulse = (f: number) =>
  f < at("dav") || f >= at("outro")
    ? 0
    : Math.exp((-4 * (f % (BEAT * 2))) / (BEAT * 2));

export const useStage = () => {
  const { width: W, height: H } = useVideoConfig();
  return { W, H, P: H > W };
};
