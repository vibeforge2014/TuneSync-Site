import { Video } from "@remotion/media";
import type { CSSProperties, ReactNode } from "react";
import { Img, interpolate, Sequence, useCurrentFrame } from "remotion";
import { media, shared, useCopy, useLang, useStage } from "./copy";
import { ICON_AT } from "./Covers";
import { deviceSize, poseAt, PORTRAIT_SCALE, type Pose } from "./pose";
import { kick, S, sp, SNAP, rand } from "./timeline";

const useSrc = () => {
  const lang = useLang();
  return (p: string) => media(lang, p);
};

// 屏幕内容时间表：[开始帧, 结束帧, 素材, 素材起点(秒), 倍速]
type Clip = {
  from: number;
  to: number;
  clip: string;
  start: number;
  rate?: number;
};
const MONTAGE_CUTS: [string, number][] = [
  ["home", 2.6],
  ["foryou", 2.0],
  ["library", 2.2],
  ["player", 3.6],
  ["swipe", 5.3],
  ["lyrics", 4.2],
  ["karaoke", 3.0],
  ["eq", 4.3],
];
const CLIPS: Clip[] = [
  {
    from: S.sources,
    to: S.wall + 120,
    clip: "library",
    start: 0.8,
    rate: 0.85,
  },
  // 播放器：封面卡组在 S.player + 60 附近被划走，与背景转绿同拍
  { from: S.wall + 120, to: S.lyrics, clip: "swipe", start: 0.2 },
  { from: S.lyrics, to: S.stems, clip: "lyrics", start: 0.5 },
  {
    from: S.stems + 120,
    to: S.studio,
    clip: "karaoke",
    start: 2.4,
    rate: 0.9,
  },
  // 录音棚：双轨工作台 → 人声动态 / EQ
  { from: S.studio, to: S.studio + 120, clip: "studio", start: 1.0 },
  // eq 素材 3.6s 处点下「温暖」预设，对齐 Features.tsx 的 WARM_AT
  { from: S.studio + 120, to: S.recognize, clip: "eq", start: 3.3 },
  // 识曲：标签补全后的唱片架
  {
    from: S.recognize,
    to: S.montage,
    clip: "library",
    start: 2.4,
    rate: 0.8,
  },
  ...MONTAGE_CUTS.map(([clip, start], i) => ({
    from: S.montage + i * 15,
    to: S.montage + (i + 1) * 15,
    clip,
    start,
  })),
];
const SWITCHES = [
  ICON_AT,
  S.sources,
  S.lyrics,
  S.stems,
  S.stems + 120,
  S.studio,
  S.studio + 120,
  S.recognize,
  ...MONTAGE_CUTS.map((_, i) => S.montage + i * 15),
];

const fill: CSSProperties = {
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
};

const ScreenContent = () => {
  const f = useCurrentFrame();
  const src = useSrc();
  const still =
    f < S.sources || f >= S.outro
      ? "home-still.png"
      : f >= S.stems && f < S.stems + 120
        ? "karaoke-freeze.png"
        : null;
  return (
    <>
      {still && (
        <Img src={src(still)} style={{ ...fill, objectFit: "cover" }} />
      )}
      {CLIPS.map((c) => (
        <Sequence
          key={`${c.clip}-${c.from}`}
          from={c.from}
          durationInFrames={c.to - c.from}
          premountFor={30}
        >
          <Video
            src={src(`${c.clip}.mp4`)}
            muted
            trimBefore={Math.round(c.start * 60)}
            playbackRate={c.rate ?? 1}
            objectFit="cover"
            style={fill}
          />
        </Sequence>
      ))}
    </>
  );
};

// 首页静帧按界面层级切片（原图 1206×2622 的纵向像素区间），用于分层爆炸
const SLICES: { y0: number; y1: number; z: number }[] = [
  { y0: 0, y1: 230, z: 80 }, // 状态栏
  { y0: 330, y1: 510, z: 150 }, // 标题
  { y0: 520, y1: 1040, z: 280 }, // 为你推荐卡片
  { y0: 1110, y1: 1915, z: 200 }, // 最近播放
  { y0: 1975, y1: 2360, z: 120 }, // 最近添加
  { y0: 2360, y1: 2590, z: 360 }, // 悬浮标签栏
];

const Exploded = ({
  e,
  sw,
  sh,
  sr,
}: {
  e: number;
  sw: number;
  sh: number;
  sr: number;
}) => {
  const src = useSrc();
  return (
    <>
      <div
        style={{
          ...fill,
          borderRadius: sr,
          background: "#121212",
          transform: `translateZ(${e * 10}px)`,
        }}
      />
      {SLICES.map((sl, i) => {
        const top = (sl.y0 / 2622) * sh;
        const height = ((sl.y1 - sl.y0) / 2622) * sh;
        const spread = e * sl.z;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 0,
              top,
              width: sw,
              height,
              overflow: "hidden",
              borderRadius: i === 0 ? `${sr}px ${sr}px 10px 10px` : 14,
              transform: `translate3d(${e * (i % 2 ? 10 : -10)}px, 0, ${spread}px)`,
              boxShadow: `0 0 0 ${1.5 * e}px rgba(255,122,82,${0.75 * e}), 0 ${30 * e}px ${50 * e}px rgba(0,0,0,${0.55 * e})`,
            }}
          >
            <Img
              src={src("home-still.png")}
              style={{
                position: "absolute",
                left: 0,
                top: -top,
                width: sw,
                height: sh,
              }}
            />
          </div>
        );
      })}
    </>
  );
};

const Device = ({
  pose,
  children,
  edges = true,
  glow = 0,
  style,
}: {
  pose: Pose;
  children: ReactNode;
  edges?: boolean;
  glow?: number;
  style?: CSSProperties;
}) => {
  const { w, h, bezel, radius, sw, sh } = deviceSize(pose.m);
  const back = pose.e * -70;
  return (
    <div
      style={{
        position: "absolute",
        left: -w / 2,
        top: -h / 2,
        width: w,
        height: h,
        transformStyle: "preserve-3d",
        ...style,
      }}
    >
      {edges &&
        pose.m > 0.4 &&
        [1, 2, 3, 4, 5, 6, 7].map((d) => (
          <div
            key={d}
            style={{
              ...fill,
              borderRadius: radius,
              background: d === 7 ? "#050505" : "#1d1b1a",
              transform: `translateZ(${back - d * 1.6}px)`,
            }}
          />
        ))}
      <div
        style={{
          ...fill,
          borderRadius: radius,
          background:
            "linear-gradient(145deg,#4a4642 0%,#1c1a19 22%,#0c0b0b 60%,#2c2926 100%)",
          boxShadow: `0 0 ${50 + 70 * glow}px rgba(255,104,64,${0.18 + 0.3 * glow}), 0 40px 90px rgba(0,0,0,.6)`,
          transform: `translateZ(${back}px)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: bezel,
          top: bezel,
          width: sw,
          height: sh,
          transformStyle: "preserve-3d",
        }}
      >
        {children}
      </div>
    </div>
  );
};

const Screen = ({
  pose,
  flash,
  children,
}: {
  pose: Pose;
  flash: number;
  children: ReactNode;
}) => {
  const { sw, sh, sr } = deviceSize(pose.m);
  const iconOpacity = interpolate(pose.m, [0, 0.35], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const contentOpacity = interpolate(pose.m, [0.08, 0.45], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const sheen = 50 + pose.ry * 1.4 + pose.rz * 2;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        width: sw,
        height: sh,
        borderRadius: sr,
        overflow: "hidden",
        background: "#111",
      }}
    >
      <div style={{ ...fill, opacity: contentOpacity }}>{children}</div>
      <Img
        src={shared("icon.png")}
        style={{ ...fill, objectFit: "cover", opacity: iconOpacity }}
      />
      <div
        style={{
          ...fill,
          background: `linear-gradient(115deg, transparent ${sheen - 22}%, rgba(255,255,255,.09) ${sheen}%, transparent ${sheen + 22}%)`,
          mixBlendMode: "screen",
        }}
      />
      {flash > 0.01 && (
        <div
          style={{
            ...fill,
            background: "#fff",
            opacity: flash * 0.55,
            mixBlendMode: "overlay",
          }}
        />
      )}
    </div>
  );
};

// —— 手机墙：与主手机同处一个 3D 平面，奇偶列反向滚动 ——
const Wall = ({ pose, f }: { pose: Pose; f: number }) => {
  const src = useSrc();
  if (pose.wall < 0.01) return null;
  const { w, h, radius } = deviceSize(1);
  const gapX = 70;
  const gapY = 80;
  const spread = 1 + (1 - Math.min(1, pose.wall)) * 0.7;
  const cells: ReactNode[] = [];
  const rows = 8;
  const period = (h + gapY) * rows;
  for (let c = -5; c <= 5; c++) {
    const dir = c % 2 === 0 ? 1 : -1;
    const scroll =
      c === 0 ? 0 : dir * (f - S.wall) * (2.2 + Math.abs(c) * 0.25);
    for (let r = -4; r < 4; r++) {
      if (c === 0 && r === 0) continue;
      let y = r * (h + gapY) + scroll;
      y = ((((y + period / 2) % period) + period) % period) - period / 2;
      const img = Math.floor(rand(c * 31 + r * 7) * 16);
      cells.push(
        <div
          key={`${c}:${r}`}
          style={{
            position: "absolute",
            left: -w / 2 + c * (w + gapX) * spread,
            top: -h / 2 + y * spread,
            width: w,
            height: h,
            borderRadius: radius,
            padding: 12,
            boxSizing: "border-box",
            background: "linear-gradient(145deg,#3a3633,#0d0c0c 55%,#24211f)",
            opacity:
              Math.min(1, pose.wall) * (1 - Math.min(1, Math.abs(c) / 7)),
            transform: `translateZ(${-20 + rand(c + r * 13) * 30}px)`,
          }}
        >
          <Img
            src={src(`wall/w${img}.jpg`)}
            style={{
              width: "100%",
              height: "100%",
              borderRadius: radius - 12,
              objectFit: "cover",
              display: "block",
            }}
          />
        </div>,
      );
    }
  }
  return <>{cells}</>;
};

// —— 人声 / 伴奏 分身 ——
const STEMS = [
  {
    dir: -1,
    key: "vocals",
    tint: "rgb(255,98,64)",
    glow: "rgba(255,98,64,.75)",
  },
  {
    dir: 1,
    key: "backing",
    tint: "rgb(98,118,255)",
    glow: "rgba(98,118,255,.75)",
  },
] as const;

const Ghosts = ({ pose, f }: { pose: Pose; f: number }) => {
  const src = useSrc();
  const copy = useCopy();
  const on = (start: number) => (f >= start ? sp(f, start, SNAP) : 0);
  const split = on(S.stems + 4) - on(S.stems + 120);
  const { P } = useStage();
  if (split < 0.005) return null;
  // 竖屏三台手机并排，分身离得更近
  const spread = P ? 34 : 150;
  const { w, h, radius, sw, sh, sr } = deviceSize(pose.m);
  return (
    <>
      {STEMS.map((g) => (
        <div
          key={g.key}
          style={{
            position: "absolute",
            left: -w / 2,
            top: -h / 2,
            width: w,
            height: h,
            transformStyle: "preserve-3d",
            opacity: Math.min(1, split * 1.4),
            transform: `translate3d(${g.dir * (w + spread) * split}px, ${-14 * split}px, ${-40 * split}px) rotateY(${-g.dir * 18 * split}deg)`,
          }}
        >
          <div
            style={{
              ...fill,
              borderRadius: radius,
              background: "#0b0b0d",
              boxShadow: `0 0 ${80 * split}px ${g.glow}`,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 12,
              top: 12,
              width: sw,
              height: sh,
              borderRadius: sr,
              overflow: "hidden",
            }}
          >
            <Img
              src={src("karaoke-freeze.png")}
              style={{
                ...fill,
                objectFit: "cover",
                filter: "grayscale(1) contrast(1.15)",
              }}
            />
            <div
              style={{ ...fill, background: g.tint, mixBlendMode: "multiply" }}
            />
            <div
              style={{
                ...fill,
                background: g.tint,
                opacity: 0.25,
                mixBlendMode: "screen",
              }}
            />
          </div>
          <div
            style={{
              position: "absolute",
              left: -240,
              right: -240,
              top: -118,
              whiteSpace: "nowrap",
              textAlign: "center",
              fontSize: copy.stems.labelSize,
              fontWeight: 800,
              letterSpacing: copy.stems.labelSize > 60 ? 8 : 2,
              color: g.tint,
              textShadow: `0 0 40px ${g.glow}`,
              transform: `translateY(${(1 - split) * 30}px)`,
            }}
          >
            {copy.stems[g.key]}
          </div>
        </div>
      ))}
    </>
  );
};

export const Hero = () => {
  const f = useCurrentFrame();
  const { W, H, P } = useStage();
  const pose = poseAt(f, P);
  const { sw, sh, sr } = deviceSize(pose.m);
  const visible = interpolate(f, [ICON_AT, ICON_AT + 4], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  if (visible <= 0) return null;
  // 片头心跳：图标在每次底鼓时轻微鼓起
  const heartbeat = f < S.explode ? kick(f, 7) * 0.07 : 0;
  const glow = kick(f) * (f >= S.explode ? 1 : 0.6);
  let flash = 0;
  for (const s of SWITCHES)
    if (f >= s) flash = Math.max(flash, Math.exp(-(f - s) / 5));
  const dim = Math.max(0, pose.dim);
  return (
    <div
      style={{
        position: "absolute",
        left: pose.x * W,
        top: pose.y * H,
        width: 0,
        height: 0,
        transformStyle: "preserve-3d",
        opacity: visible,
        transform: `rotateX(${pose.rx}deg) rotateY(${pose.ry}deg) rotateZ(${pose.rz}deg) scale(${pose.s * (P ? PORTRAIT_SCALE : 1) * (1 + heartbeat)})`,
        filter:
          dim > 0.01
            ? `brightness(${1 - (P ? 0.72 : 0.55) * dim}) blur(${dim * (P ? 6 : 3)}px)`
            : undefined,
      }}
    >
      <Wall pose={pose} f={f} />
      <Ghosts pose={pose} f={f} />
      <Device pose={pose} glow={glow}>
        {pose.e > 0.004 ? (
          <Exploded e={pose.e} sw={sw} sh={sh} sr={sr} />
        ) : (
          <Screen pose={pose} flash={flash}>
            <ScreenContent />
          </Screen>
        )}
      </Device>
    </div>
  );
};
