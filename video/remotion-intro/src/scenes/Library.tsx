import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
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

export const Library = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Beats 0 -> 2: Live-action evening sofa listening hook ("边扫描，边听歌"), snapping into live metadata UI on Beat 2
  const uiStart = beatFrame(1.85, fps);
  const entry = easeSnap(frame, uiStart, beatFrame(3.2, fps));
  const uiOpacity = easeOut(frame, uiStart, uiStart + 8);
  const scan = easeOut(frame, beatFrame(2.4, fps), beatFrame(4.4, fps));

  // Shot 3B (Beat 4 = 10.00s): true f/1.8 cinema rack-focus onto the clean zh-CN album wall
  const bar2 = beatFrame(4, fps);
  const rackFocus = easeCinema(frame, bar2 - 0.1 * fps, bar2 + 0.65 * fps);
  const bar2Accent =
    frame >= bar2 - 2 ? Math.exp(-0.2 * Math.max(0, frame - bar2)) : 0;
  const sheen = easeOut(frame, bar2 - 0.04 * fps, bar2 + 0.56 * fps);
  const drift = easeOut(frame, beatFrame(2.2, fps), beatFrame(8, fps));

  // Live UI micro-motion: coral scraping progress advances cleanly
  const scrapeProgress = interpolate(
    frame,
    [beatFrame(1.8, fps), beatFrame(7.5, fps)],
    [67.2, 81.2],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const camX = -16 + 40 * rackFocus + 10 * drift;
  const camY = 10 - 18 * rackFocus;
  const camScale = 1 + 0.045 * rackFocus + 0.02 * drift;

  const backTx = -106 * (1 - rackFocus) + 16 * drift;
  const backTy = 44 * (1 - entry) + 22 * (1 - rackFocus) - 8 * drift;
  const backRotY = -13 + 6.5 * rackFocus;
  const backRotZ = 2 + 6 * rackFocus + 0.8 * drift;
  const backScale = 0.87 + 0.11 * rackFocus + 0.02 * drift;
  const backBlur = 3.0 * (1 - rackFocus);

  const frontTx = 85 * (1 - entry) - 26 * rackFocus - 6 * drift;
  const frontTy = 64 * (1 - entry) - 10 * drift;
  const frontRotY = -13 * (1 - entry) - 5 + 7.5 * rackFocus;
  const frontRotZ = -2 * rackFocus;
  const frontScale = 0.96 + 0.04 * entry - 0.02 * rackFocus + 0.02 * drift;

  return (
    <Stage
      scene="library"
      showSignal
      cameraX={camX}
      cameraY={camY}
      cameraScale={camScale}
      flareOpacity={0.42 * bar2Accent}
    >
      {/* Beats 0 -> 2.3: Relaxed evening sofa listening with warm coral floor lamp (shifted right so subject sits clear of left headline) */}
      <LiveClip
        src="product/flow-clip-c.mp4"
        startSec={1.4}
        fromFrame={0}
        durationInFrames={46}
        fadeInFrames={0}
        fadeOutFrames={10}
        maxOpacity={0.95}
        scrim="left"
        scaleFrom={1.24}
        scaleTo={1.32}
        offsetXPct={10}
        offsetYPct={2}
        filter="contrast(1.07) saturate(0.95) brightness(0.88)"
      />
      <FeatureCopy
        kicker="02 · 后台整理"
        title={"边扫描\n边听歌"}
        description={"已入库的歌曲可以立即播放，\n封面和歌曲信息在后台补全。"}
      />
      <Phone
        className="library-back"
        screen={{ name: "albums", label: "自动补全封面后的专辑与歌单墙" }}
        sheenProgress={sheen}
        blurPx={backBlur}
        rimBoost={0.18 + 0.56 * rackFocus * (0.65 + 0.35 * bar2Accent)}
        style={{
          transform: `perspective(1700px) translate3d(${backTx}px, ${backTy}px, 0) rotateY(${backRotY}deg) rotate(${backRotZ}deg) scale(${backScale})`,
          opacity: uiOpacity * (0.44 + 0.56 * rackFocus),
        }}
      />
      <Phone
        className="library-front"
        screen={{ name: "metadata", label: "曲库元数据和歌词补全进度" }}
        scanProgress={scan}
        rimBoost={0.3 + 0.4 * bar2Accent}
        screenOverlay={
          <div
            className="ui-scrape-fill"
            aria-hidden="true"
            style={{ width: `${scrapeProgress.toFixed(2)}%` }}
          >
            <span className="ui-scrape-spark" />
          </div>
        }
        style={{
          transform: `perspective(1700px) translate3d(${frontTx}px, ${frontTy}px, 0) rotateY(${frontRotY}deg) rotate(${frontRotZ}deg) scale(${frontScale})`,
          opacity: uiOpacity,
        }}
      />
    </Stage>
  );
};
