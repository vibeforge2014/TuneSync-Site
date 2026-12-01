import { useCurrentFrame, useVideoConfig } from "remotion";
import { beatFrame } from "../timing";
import {
  AppIcon,
  easeCinema,
  easeInOut,
  easeOut,
  easeSnap,
  LiveClip,
  Phone,
  Stage,
} from "../visuals";

export const Opening = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Beat 0 (0.00s): clean, weighted hero lock-in over live-action lifestyle hook
  const iconSnap = easeSnap(frame, 0, 0.34 * fps);
  const titleSnap = easeSnap(frame, 0, 0.38 * fps);
  const openingFlash = Math.exp(-frame / 7.5);

  // Beat 1 (0.50s): tagline + coral laser bar lock-in
  const snare = beatFrame(1, fps, true);
  const subRule = easeSnap(frame, snare - 0.1 * fps, snare + 0.22 * fps);
  const subSnap = easeSnap(frame, snare - 0.06 * fps, snare + 0.26 * fps);

  // Beat 2.6 -> 3.6 (1.30s -> 1.80s): snappy Retina iPhone hero sweep as live-action pulls out
  const revealStart = beatFrame(2.5, fps, true);
  const phoneReveal = easeSnap(frame, revealStart, beatFrame(3.8, fps, true));
  const phoneOpacity = easeOut(frame, revealStart, revealStart + 8);
  const approach = 1 - phoneReveal;

  // Beat 4 (2.00s): smooth weighted orbital push (hardware stays dignified & steady)
  const bar2 = beatFrame(4, fps, true);
  const orbit = easeCinema(frame, beatFrame(3.4, fps, true), 4 * fps);
  const bar2Accent =
    frame >= bar2 - 2 ? Math.exp(-0.2 * Math.max(0, frame - bar2)) : 0;
  const sheen = easeOut(
    frame,
    beatFrame(3.2, fps, true),
    beatFrame(5.2, fps, true),
  );

  const camX = -32 * approach + 22 * orbit;
  const camY = -18 * approach + 12 * orbit;
  const camScale = 1 + 0.12 * approach + 0.04 * orbit;

  const tx = 240 * approach - 20 * orbit;
  const ty = 110 * approach - 14 * orbit;
  const rotZ = 5 - 15 * approach - 2.2 * orbit;
  const rotY = -8 - 17 * approach + 5.5 * orbit;
  const rotX = 2 + 12 * approach - 1.5 * orbit;
  const scale = 1 + 0.44 * approach + 0.042 * orbit;

  return (
    <Stage
      scene="opening"
      showSignal
      cameraX={camX}
      cameraY={camY}
      cameraScale={camScale}
      flareOpacity={0.56 * openingFlash + 0.34 * bar2Accent}
    >
      {/* Beats 0 -> 3 (0.00s -> 1.53s): High-energy live-action headphones-on hook (mirrored so subject sits right, clear of left title) */}
      <LiveClip
        src="product/flow-clip-a.mp4"
        startSec={0.52}
        fromFrame={0}
        durationInFrames={46}
        fadeInFrames={0}
        fadeOutFrames={11}
        maxOpacity={0.94}
        scrim="left"
        mirror
        scaleFrom={1.18}
        scaleTo={1.26}
        offsetXPct={7}
        filter="contrast(1.08) saturate(0.92) brightness(0.84)"
      />
      <section
        className="opening-copy"
        style={{
          transform: `translate3d(${10 * orbit}px, ${-8 * orbit}px, 0)`,
        }}
      >
        <div
          className="opening-icon-wrap"
          style={{
            scale: 0.94 + 0.06 * iconSnap,
            opacity: 0.96 + 0.04 * iconSnap,
          }}
        >
          <div
            className="opening-icon-halo"
            aria-hidden="true"
            style={{ opacity: 0.65 + 0.35 * openingFlash + 0.2 * bar2Accent }}
          />
          <AppIcon className="opening-icon" />
        </div>
        <h1
          style={{
            transform: `translate3d(0, ${16 * (1 - titleSnap)}px, 0) scale(${1.03 - 0.03 * titleSnap})`,
            opacity: 0.96 + 0.04 * titleSnap,
          }}
        >
          TuneSync
        </h1>
        <div className="opening-subtitle-wrap">
          <span
            className="opening-rule"
            aria-hidden="true"
            style={{ scale: `1 ${subRule}` }}
          />
          <p
            style={{
              translate: `0 ${14 * (1 - subSnap)}px`,
              opacity: subSnap,
            }}
          >
            你的 NAS 无损音乐播放器
          </p>
        </div>
        <div
          className="opening-tech-tags"
          style={{
            opacity: easeInOut(
              frame,
              beatFrame(1.4, fps, true),
              beatFrame(2.4, fps, true),
            ),
            translate: `0 ${8 * (1 - easeSnap(frame, beatFrame(1.4, fps, true), beatFrame(2.4, fps, true)))}px`,
          }}
        >
          <span>NAS 曲库</span>
          <i aria-hidden="true" />
          <span>FLAC / ALAC</span>
          <i aria-hidden="true" />
          <span>同步歌词</span>
          <i aria-hidden="true" />
          <span>K 歌录音</span>
        </div>
      </section>
      <Phone
        className="opening-phone"
        screen={{ name: "home", label: "TuneSync 首页和音乐推荐" }}
        sheenProgress={sheen}
        rimBoost={0.34 + 0.55 * openingFlash + 0.45 * bar2Accent}
        style={{
          transform: `perspective(1700px) translate3d(${tx}px, ${ty}px, 0) rotateY(${rotY}deg) rotateX(${rotX}deg) rotate(${rotZ}deg) scale(${scale})`,
          opacity: phoneOpacity,
        }}
      />
    </Stage>
  );
};
