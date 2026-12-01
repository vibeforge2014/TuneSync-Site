import { useCurrentFrame, useVideoConfig } from "remotion";
import { beatFrame } from "../timing";
import {
  easeCinema,
  easeOut,
  easeSnap,
  FeatureCopy,
  LiveClip,
  Phone,
  Stage,
} from "../visuals";

export const Sources = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Beats 0 -> 2: Live-action studio hardware cutaway on left, snapping into Retina sources UI on Beat 2
  const uiStart = beatFrame(1.75, fps);
  const entry = easeSnap(frame, uiStart, beatFrame(3.1, fps));
  const uiOpacity = easeOut(frame, uiStart, uiStart + 8);
  const scan = easeOut(frame, beatFrame(2.4, fps), beatFrame(4.8, fps));

  // Shot 2B (Beat 4 = 6.00s): Weighted dolly-back to full hero view (never clips top status bar)
  const bar2 = beatFrame(4, fps);
  const pullback = easeCinema(frame, beatFrame(3.8, fps), beatFrame(5.8, fps));
  const lateDrift = easeOut(frame, beatFrame(5.4, fps), beatFrame(8, fps));
  const bar2Accent =
    frame >= bar2 - 2 ? Math.exp(-0.22 * Math.max(0, frame - bar2)) : 0;
  const sheen = easeOut(frame, bar2 - 0.06 * fps, bar2 + 0.56 * fps);

  const macro = 1 - pullback;
  const camX = -18 * macro + 20 * pullback + 10 * lateDrift;
  const camY = 12 * macro - 10 * pullback;
  const camScale = 1.05 * macro + 1.0 * pullback + 0.025 * lateDrift;

  const tx = -95 * (1 - entry) + 18 * macro + 8 * lateDrift;
  const ty = 44 * (1 - entry) - 10 * macro - 6 * lateDrift;
  const rotY = 10 * macro + 4 * pullback + 14 * (1 - entry) - 2 * lateDrift;
  const rotX = 4 * macro + 0.8 * pullback;
  const rotZ = -2.2 * macro - 1 * pullback;
  const scale =
    (0.95 + 0.05 * entry) * (1.07 * macro + 1.0 * pullback) +
    0.02 * lateDrift;

  return (
    <Stage
      scene="sources"
      showSignal
      cameraX={camX}
      cameraY={camY}
      cameraScale={camScale}
      flareOpacity={0.38 * bar2Accent}
    >
      {/* Beats 0 -> 2.1: Tactile dark studio audio hardware macro under coral + slate lighting */}
      <LiveClip
        src="product/flow-clip-c.mp4"
        startSec={4.76}
        fromFrame={0}
        durationInFrames={44}
        fadeInFrames={0}
        fadeOutFrames={10}
        maxOpacity={0.95}
        scrim="right"
        scaleFrom={1.06}
        scaleTo={1.15}
        offsetXPct={-2}
        filter="contrast(1.08) saturate(0.95) brightness(0.92)"
      />
      <Phone
        className="sources-phone"
        screen={{ name: "sources", label: "添加 WebDAV、SMB 与媒体服务器" }}
        scanProgress={scan}
        sheenProgress={sheen}
        rimBoost={0.28 + 0.55 * bar2Accent}
        style={{
          transform: `perspective(1700px) translate3d(${tx}px, ${ty}px, 0) rotateY(${rotY}deg) rotateX(${rotX}deg) rotate(${rotZ}deg) scale(${scale})`,
          opacity: uiOpacity,
        }}
      />
      <FeatureCopy
        kicker="01 · 多端接入"
        title={"音乐在哪\n就从哪听"}
        description={"连接 NAS 和媒体服务器，\n也可以导入本地音乐文件夹。"}
      />
    </Stage>
  );
};
