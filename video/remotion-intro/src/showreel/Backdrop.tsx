import { useAudioData, visualizeAudio } from "@remotion/media-utils";
import {
  AbsoluteFill,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { useStage } from "./copy";
import { poseAt } from "./pose";
import { ease, FPS, impact, kick, S } from "./timeline";

export const SCORE = staticFile("showreel/score.wav");

/** 真实音频频谱（对数分布），未加载时返回 0 */
export const useSpectrum = (bins = 64) => {
  const f = useCurrentFrame();
  const audio = useAudioData(SCORE);
  if (!audio) return new Array<number>(bins).fill(0);
  return visualizeAudio({
    fps: FPS,
    frame: f,
    audioData: audio,
    numberOfSamples: 256,
    optimizeFor: "speed",
  })
    .slice(0, bins)
    .map((v) => Math.min(1, Math.pow(v, 0.55) * 1.6));
};

/** 段落主色：随章节在珊瑚 / 琥珀 / 靛蓝之间过渡 */
const tone = (f: number) => {
  // 录屏在这里把封面卡组划到了绿色封面的《山间来信》/ Letters from the Hills
  const swipe =
    f >= S.player && f < S.lyrics
      ? ease(f, S.player + 60, S.player + 100)
      : 0;
  if (f >= S.stems && f < S.studio) return [120, 116, 255];
  // 识曲段转琥珀，和卡片上的声呐波纹同色
  if (f >= S.recognize && f < S.montage) {
    const k = ease(f, S.recognize - 10, S.recognize + 10);
    return [255, 110 + 60 * k, 72 + 18 * k];
  }
  if (swipe > 0) return [255 - 50 * swipe, 120 + 80 * swipe, 82 + 20 * swipe];
  return [255, 110, 72];
};

const Ring = ({
  cx,
  cy,
  radius,
  energy,
  spectrum,
  len: maxLen,
}: {
  cx: number;
  cy: number;
  radius: number;
  energy: number;
  spectrum: number[];
  len: number;
}) => {
  const f = useCurrentFrame();
  const [r, g, b] = tone(f);
  const n = 180;
  const bars = [];
  for (let i = 0; i < n; i++) {
    // 左右镜像，低频在顶部
    const k = i < n / 2 ? i : n - 1 - i;
    const v = spectrum[Math.floor((k / (n / 2)) * spectrum.length * 0.85)] ?? 0;
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const len = 6 + v * maxLen * energy;
    const x1 = cx + Math.cos(a) * radius;
    const y1 = cy + Math.sin(a) * radius;
    const x2 = cx + Math.cos(a) * (radius + len);
    const y2 = cy + Math.sin(a) * (radius + len);
    bars.push(
      <line
        key={i}
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={`rgba(${r},${g},${b},${0.35 + 0.6 * v})`}
        strokeWidth={4}
        strokeLinecap="round"
      />,
    );
  }
  return <>{bars}</>;
};

export const Backdrop = () => {
  const f = useCurrentFrame();
  const { W, H, P } = useStage();
  const pose = poseAt(f, P);
  const spectrum = useSpectrum();
  const k = kick(f);
  const hit = impact(f);
  const [r, g, b] = tone(f);
  const cx = pose.x * W;
  const cy = pose.y * H;
  const bass = (spectrum[0] + spectrum[1] + spectrum[2]) / 3;

  // 频谱环：播放器段最强，片尾围绕图标
  const ringPlayer =
    ease(f, S.player - 30, S.player + 10) *
    (1 - ease(f, S.lyrics - 20, S.lyrics + 10));
  const ringOutro = ease(f, S.outro, S.outro + 30);
  const ringEnergy = Math.max(ringPlayer, ringOutro * 0.8);
  const ringRadius =
    f >= S.outro ? 150 + 24 * hit : (P ? 440 : 470) + 14 * bass;
  const ringLen = f >= S.outro ? 70 : 150;

  // 地平线网格（片头与快剪更明显）
  const gridOpacity =
    0.06 + 0.05 * k + (f >= S.montage && f < S.outro ? 0.08 : 0);
  const gridShift = (f * 3) % 120;

  return (
    <AbsoluteFill style={{ background: "#060505", overflow: "hidden" }}>
      {/* 跟随主体的环境光 */}
      <div
        style={{
          position: "absolute",
          left: cx - 900,
          top: cy - 900,
          width: 1800,
          height: 1800,
          borderRadius: "50%",
          background: `radial-gradient(circle, rgba(${r},${g},${b},${0.2 + 0.16 * k + 0.25 * hit}) 0%, rgba(${r},${g},${b},0.05) 38%, transparent 62%)`,
          opacity: interpolate(f, [150, 240], [0.35, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      />
      {/* 透视地面网格 */}
      <div
        style={{
          position: "absolute",
          left: -600,
          right: -600,
          top: H * 0.52,
          height: 1400,
          transform: "perspective(900px) rotateX(72deg)",
          transformOrigin: "50% 0%",
          backgroundImage: `linear-gradient(rgba(255,255,255,${gridOpacity}) 1.5px, transparent 1.5px), linear-gradient(90deg, rgba(255,255,255,${gridOpacity}) 1.5px, transparent 1.5px)`,
          backgroundSize: "120px 120px",
          backgroundPosition: `0 ${gridShift}px`,
          maskImage:
            "linear-gradient(to bottom, transparent, black 30%, black 60%, transparent)",
        }}
      />
      {ringEnergy > 0.01 && (
        <svg
          width={W}
          height={H}
          style={{ position: "absolute", inset: 0, opacity: ringEnergy }}
        >
          <Ring
            cx={cx}
            cy={cy}
            radius={ringRadius}
            energy={ringEnergy}
            spectrum={spectrum}
            len={ringLen}
          />
        </svg>
      )}
      {/* 冲击波 */}
      {[S.explode, S.player, S.stems, S.studio, S.outro].map((s) =>
        f >= s && f < s + 70 ? (
          <div
            key={s}
            style={{
              position: "absolute",
              left: cx,
              top: cy,
              width: 0,
              height: 0,
            }}
          >
            {[0, 8, 16].map((d) => {
              const t = Math.max(0, (f - s - d) / 60);
              const rad = 120 + t * 1300;
              return (
                <div
                  key={d}
                  style={{
                    position: "absolute",
                    left: -rad,
                    top: -rad,
                    width: rad * 2,
                    height: rad * 2,
                    borderRadius: "50%",
                    border: `${3 - d / 8}px solid rgba(${r},${g},${b},${(1 - t) * 0.6})`,
                  }}
                />
              );
            })}
          </div>
        ) : null,
      )}
    </AbsoluteFill>
  );
};

/** 顶层：暗角 + 动态胶片颗粒 + 冲击闪白 */
export const Finish = () => {
  const f = useCurrentFrame();
  const { W, H } = useStage();
  const flash = Math.max(
    ...[S.explode, S.player, S.stems, S.studio, S.recognize, S.outro].map((s) =>
      f >= s ? Math.exp(-(f - s) / 4) : 0,
    ),
  );
  const fadeIn = interpolate(f, [0, 20], [1, 0], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 85% 85% at 50% 50%, transparent 55%, rgba(0,0,0,.62) 100%)",
        }}
      />
      <svg
        width={W}
        height={H}
        style={{
          position: "absolute",
          inset: 0,
          opacity: 0.07,
          mixBlendMode: "overlay",
        }}
      >
        <filter id="sr-grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.85"
            numOctaves="2"
            seed={f % 12}
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width={W} height={H} filter="url(#sr-grain)" />
      </svg>
      {flash > 0.01 && (
        <AbsoluteFill style={{ background: "#fff", opacity: flash * 0.32 }} />
      )}
      {fadeIn > 0 && (
        <AbsoluteFill style={{ background: "#000", opacity: fadeIn }} />
      )}
    </AbsoluteFill>
  );
};
