import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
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

export const Karaoke = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Beats 0 -> 2.8: Fast two-shot studio live-action montage (singing into mic -> turning mixing dial),
  // match-cutting cleanly into dual-phone K歌 + 后期混音 Retina UI!
  const uiStart = beatFrame(2.45, fps);
  const entry = easeSnap(frame, uiStart, beatFrame(3.4, fps));
  const uiOpacity = easeOut(frame, uiStart, uiStart + 6);

  // Beat 2.8 -> 3.9: High-res 1206x2622 Mixing Studio sweeps in right on the beat
  const editStart = beatFrame(2.8, fps);
  const editorEntry = easeSnap(frame, editStart, beatFrame(3.9, fps));
  const lockBeat = beatFrame(3.9, fps);
  const lockAccent =
    frame >= lockBeat - 2 ? Math.exp(-0.22 * Math.max(0, frame - lockBeat)) : 0;

  // Beat 4.5 (18.25s): Specular sheen glides across dual vocal + accompaniment waveforms
  const sheenStart = beatFrame(4.4, fps);
  const sheen = easeOut(frame, sheenStart, sheenStart + 0.6 * fps);
  const dolly = easeCinema(frame, beatFrame(3.4, fps), beatFrame(8, fps));

  // Live UI micro-motion: crisp white-coral Playhead sweeps across BOTH vocal & accompaniment waveforms
  const playheadLeft = interpolate(
    frame,
    [beatFrame(3.1, fps), beatFrame(8, fps)],
    [6.0, 91.5],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const camX = -18 * (1 - editorEntry) + 24 * dolly;
  const camY = 14 * (1 - editorEntry) - 12 * dolly;
  const camScale = 1 + 0.045 * dolly;

  const backTx = 68 * (1 - entry) + 46 * (1 - editorEntry) - 16 * dolly;
  const backTy = 58 * (1 - entry) - 8 * dolly;
  const backRotY = -5 * (1 - editorEntry) + 9 * editorEntry - 1.8 * dolly;
  const backRotZ = -1.4 - 4.4 * editorEntry - 0.6 * dolly;
  const backScale = 0.96 + 0.04 * entry - 0.02 * editorEntry + 0.018 * dolly;

  const frontTx = 195 * (1 - editorEntry) + 10 * dolly;
  const frontTy = 58 * (1 - editorEntry) - 12 * dolly;
  const frontRotY = -20 * (1 - editorEntry) - 5.5 + 2.5 * dolly;
  const frontRotZ = 9 * (1 - editorEntry) + 4 + 0.5 * dolly;
  const frontScale = 1.1 - 0.1 * editorEntry + 0.038 * dolly;

  return (
    <Stage
      scene="karaoke"
      showSignal={false}
      cameraX={camX}
      cameraY={camY}
      cameraScale={camScale}
      flareOpacity={0.46 * lockAccent}
    >
      {/* Beat 0 -> 1.6 (frames 0-30): Energetic woman singing into coral-lit studio condenser mic (mirrored onto right half) */}
      <LiveClip
        src="product/flow-clip-a.mp4"
        startSec={4.25}
        fromFrame={0}
        durationInFrames={31}
        fadeInFrames={0}
        fadeOutFrames={4}
        maxOpacity={0.96}
        scrim="left"
        mirror
        scaleFrom={1.04}
        scaleTo={1.11}
        filter="contrast(1.07) saturate(1.04) brightness(0.9)"
      />
      {/* Beat 1.5 -> 2.6 (frames 28-49): Fast beat-cut flash to hand turning brushed-metal studio mixing knob (mirrored onto right half) */}
      <LiveClip
        src="product/flow-clip-c.mp4"
        startSec={6.2}
        fromFrame={28}
        durationInFrames={21}
        fadeInFrames={2}
        fadeOutFrames={6}
        maxOpacity={0.95}
        scrim="left"
        mirror
        scaleFrom={1.08}
        scaleTo={1.18}
        filter="contrast(1.09) saturate(1.02) brightness(0.92)"
      />
      <Spectrum variant="karaoke" boost={0.3 * editorEntry + 0.45 * lockAccent} />
      <FeatureCopy
        kicker="04 · K 歌录音"
        title={"跟着伴奏唱\n录下自己的版本"}
        description={"分离人声与伴奏，边唱边录。\n录完可以剪辑、混音和分享。"}
      />
      <Phone
        className="karaoke-back"
        screen={{ name: "karaoke", label: "晚风 K 歌伴奏分离与录音控制" }}
        rimBoost={0.22 + 0.25 * lockAccent}
        style={{
          transform: `perspective(1700px) translate3d(${backTx}px, ${backTy}px, 0) rotateY(${backRotY}deg) rotate(${backRotZ}deg) scale(${backScale})`,
          opacity: uiOpacity,
        }}
      />
      <Phone
        className="karaoke-front"
        screen={{ name: "studio", label: "后期混音双轨波形与人声对齐" }}
        sheenProgress={sheen}
        rimBoost={0.34 + 0.55 * lockAccent}
        screenOverlay={
          <div
            className="ui-studio-playhead"
            aria-hidden="true"
            style={{
              left: `${playheadLeft.toFixed(2)}%`,
              opacity: editorEntry,
            }}
          />
        }
        style={{
          transform: `perspective(1700px) translate3d(${frontTx}px, ${frontTy}px, 0) rotateY(${frontRotY}deg) rotate(${frontRotZ}deg) scale(${frontScale})`,
          opacity: editorEntry,
        }}
      />
    </Stage>
  );
};
