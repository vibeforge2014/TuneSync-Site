import {
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Spectrum } from "../SignalField";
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

export const Listening = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Beats 0 -> 1.8: Brushed-titanium Hi-Fi headphones macro (coral + indigo rim), dissolving cleanly into lossless player
  const uiStart = beatFrame(1.4, fps);
  const entry = easeSnap(frame, uiStart, beatFrame(2.7, fps));
  const uiOpacity = easeOut(frame, uiStart, uiStart + 8);
  const preOrbit = easeOut(frame, uiStart, beatFrame(4, fps));

  // Shot 4B (Beat 4 = 14.00s HERO DROP): 3D kinetic pivot into synced Simplified Chinese lyrics
  const lyricBeat = beatFrame(4, fps);
  const pivot = easeSnap(frame, lyricBeat - 0.08 * fps, lyricBeat + 0.46 * fps);
  const lyricFade = easeSnap(
    frame,
    lyricBeat - 0.06 * fps,
    lyricBeat + 0.2 * fps,
  );
  const dropAccent =
    frame >= lyricBeat - 2
      ? Math.exp(-0.18 * Math.max(0, frame - lyricBeat))
      : 0;
  const sheen = easeOut(frame, lyricBeat - 0.06 * fps, lyricBeat + 0.48 * fps);
  const postDolly = easeCinema(frame, lyricBeat, beatFrame(8, fps));

  // Continuous live playback bar across BOTH player.webp & lyrics.webp (exact same song 晚风 0:30!)
  const liveTrackPct = interpolate(
    frame,
    [beatFrame(1.4, fps), beatFrame(8, fps)],
    [14.3, 25.2],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const lyricsScrollPx = interpolate(
    frame,
    [lyricBeat + 4, beatFrame(7.8, fps)],
    [0, -12],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const camX = -22 * (1 - pivot) + 24 * pivot + 8 * postDolly;
  const camY = 14 * (1 - pivot) - 14 * postDolly;
  const camScale = 1 + 0.035 * preOrbit + 0.05 * postDolly;

  const rotY =
    -14 * (1 - entry) -
    9 * (1 - pivot) +
    5 * pivot +
    10 * Math.sin(Math.PI * pivot) -
    3 * postDolly;
  const rotX = 5 * (1 - entry) + 2.5 * Math.sin(Math.PI * pivot);
  const rotZ = -2 * (1 - pivot) + 1.2 * pivot;
  const tx = 86 * (1 - entry);
  const ty = 58 * (1 - entry) - 12 * postDolly;
  const scale = 0.95 + 0.05 * entry + 0.04 * postDolly + 0.035 * dropAccent;

  return (
    <Stage
      scene="listening"
      showSignal={false}
      cameraX={camX}
      cameraY={camY}
      cameraScale={camScale}
      flareOpacity={0.72 * dropAccent}
    >
      {/* Beats 0 -> 1.8: Silky macro of brushed-titanium Hi-Fi headphones under exact coral + indigo rim lighting */}
      <LiveClip
        src="product/flow-clip-c.mp4"
        startSec={0}
        fromFrame={0}
        durationInFrames={36}
        playbackRate={0.62}
        fadeInFrames={0}
        fadeOutFrames={10}
        maxOpacity={0.96}
        scrim="cinema"
        scaleFrom={1.18}
        scaleTo={1.26}
        offsetXPct={8}
        filter="contrast(1.08) saturate(1.02) brightness(0.9)"
      />
      <Spectrum variant="listening" boost={dropAccent * 1.05} />
      <FeatureCopy
        kicker="03 · 无损歌词"
        title={"无损听歌\n歌词跟上"}
        description={"播放 FLAC、ALAC 曲目，\n看歌词随播放进度滚动。"}
        exitBeforeCut
      />
      <Phone
        className="listening-phone"
        screen={{ name: "player", label: "晚风 · 顾遥 无损播放页" }}
        nextScreen={{
          name: "lyrics",
          label: "同一首歌的简体中文同步歌词视图",
          opacity: lyricFade,
          slideY: 18 * (1 - lyricFade),
        }}
        screenOverlay={
          <>
            {lyricFade > 0.45 && (
              <div
                className="ui-lyrics-scroll-mask"
                aria-hidden="true"
                style={{ opacity: Math.min(1, (lyricFade - 0.45) / 0.55) }}
              >
                <Img
                  src={staticFile("product/lyrics.webp")}
                  alt=""
                  style={{
                    transform: `translate3d(0, ${lyricsScrollPx.toFixed(2)}px, 0)`,
                  }}
                />
              </div>
            )}
            {/* Erase baked-in static scrub thumb at (21.27%, 66.42%) on warm terracotta backdrop */}
            <div
              className="ui-static-dot-mask"
              aria-hidden="true"
              style={{
                left: "21.27%",
                background: "#442c22",
              }}
            />
            <div
              className="ui-playback-fill"
              aria-hidden="true"
              style={{ width: `${liveTrackPct.toFixed(2)}%` }}
            >
              <span className="ui-playback-dot" />
            </div>
          </>
        }
        sheenProgress={sheen}
        rimBoost={0.3 + 0.85 * dropAccent}
        style={{
          transform: `perspective(1700px) translate3d(${tx}px, ${ty}px, 0) rotateY(${rotY}deg) rotateX(${rotX}deg) rotate(${rotZ}deg) scale(${scale})`,
          opacity: uiOpacity,
        }}
      />
    </Stage>
  );
};
