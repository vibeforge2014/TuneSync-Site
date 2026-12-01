import { Video } from "@remotion/media";
import type { CSSProperties, ReactNode } from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { SignalField } from "./SignalField";
import {
  barPulse,
  beatFrame,
  closingMusicEnergy,
  cutHandleFrames,
} from "./timing";
import "./film.css";

export const easeOut = (frame: number, start: number, end: number) =>
  interpolate(frame, [start, end], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });

export const easeSnap = (frame: number, start: number, end: number) =>
  interpolate(frame, [start, end], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.14, 1, 0.28, 1),
  });

export const easeCinema = (frame: number, start: number, end: number) =>
  interpolate(frame, [start, end], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.32, 0, 0.18, 1),
  });

export const easeInOut = (frame: number, start: number, end: number) =>
  interpolate(frame, [start, end], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.45, 0, 0.55, 1),
  });

type SceneName =
  | "opening"
  | "sources"
  | "library"
  | "listening"
  | "karaoke"
  | "closing";

const FilmGrain = ({ id }: { id: string }) => (
  <svg
    className="film-grain"
    viewBox="0 0 1920 1080"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <filter id={`grain-${id}`}>
      <feTurbulence
        type="fractalNoise"
        baseFrequency="0.78"
        numOctaves="2"
        stitchTiles="stitch"
      />
      <feColorMatrix type="saturate" values="0" />
    </filter>
    <rect width="1920" height="1080" filter={`url(#grain-${id})`} />
  </svg>
);

export const Stage = ({
  scene,
  showSignal = true,
  cameraX = 0,
  cameraY = 0,
  cameraScale = 1,
  flareOpacity = 0,
  children,
}: {
  scene: SceneName;
  showSignal?: boolean;
  cameraX?: number;
  cameraY?: number;
  cameraScale?: number;
  flareOpacity?: number;
  children: ReactNode;
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const startsOnBeat = scene === "opening";
  const isClosing = scene === "closing";
  const energy = isClosing ? closingMusicEnergy(frame, fps) : 1;
  // Restrained bar-accent lighting (only breathes gently on major 4-beat downbeats)
  const bar = barPulse(frame, fps, startsOnBeat) * energy;

  return (
    <AbsoluteFill className={`film film--${scene}`} lang="zh-Hans">
      {/* Layer 1: Sculptural ambient key light & coral studio rim */}
      <div
        className="ambient-glow"
        aria-hidden="true"
        style={{
          opacity: (isClosing ? 0.6 : 0.86) + (isClosing ? 0.1 : 0.14) * bar,
          transform: `translate3d(${cameraX * 0.25}px, ${cameraY * 0.25}px, 0) scale(${1 + (isClosing ? 0.02 : 0.04) * bar})`,
        }}
      />
      {!isClosing && (
        <div
          className="coral-rim-wash"
          aria-hidden="true"
          style={{ opacity: 0.42 + 0.22 * bar }}
        />
      )}
      {/* Layer 2: Precision radial dial (omitted on spectrum scenes to keep 2 clean layers max) */}
      {showSignal && (
        <div
          className="signal-parallax"
          aria-hidden="true"
          style={{
            transform: `translate3d(${cameraX * 0.36}px, ${cameraY * 0.36}px, 0) scale(${1 + (cameraScale - 1) * 0.45})`,
          }}
        >
          <SignalField id={scene} />
        </div>
      )}
      {!isClosing && flareOpacity > 0.005 && (
        <div
          className="anamorphic-flare"
          aria-hidden="true"
          style={{
            opacity: flareOpacity,
            transform: `scaleX(${0.86 + 0.28 * flareOpacity})`,
          }}
        />
      )}
      {children}
      {!isClosing && <FilmGrain id={scene} />}
    </AbsoluteFill>
  );
};

export const AppIcon = ({ className }: { className: string }) => (
  <Img className={className} src={staticFile("product/icon.png")} alt="" />
);

type LiveClipProps = {
  src: "product/flow-clip-a.mp4" | "product/flow-clip-c.mp4";
  startSec: number;
  fromFrame: number;
  durationInFrames: number;
  fadeInFrames?: number;
  fadeOutFrames?: number;
  maxOpacity?: number;
  scrim?: "left" | "right" | "cinema";
  scaleFrom?: number;
  scaleTo?: number;
  offsetXPct?: number;
  offsetYPct?: number;
  mirror?: boolean;
  playbackRate?: number;
  filter?: string;
};

export const LiveClip = ({
  src,
  startSec,
  fromFrame,
  durationInFrames,
  fadeInFrames = 0,
  fadeOutFrames = 8,
  maxOpacity = 0.96,
  scrim = "left",
  scaleFrom = 1.04,
  scaleTo = 1.11,
  offsetXPct = 0,
  offsetYPct = 0,
  mirror = false,
  playbackRate = 1,
  filter = "contrast(1.06) saturate(0.95) brightness(0.88)",
}: LiveClipProps) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const localFrame = frame - fromFrame;

  const fadeIn =
    fadeInFrames > 0
      ? interpolate(localFrame, [0, fadeInFrames], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;
  const fadeOut =
    fadeOutFrames > 0
      ? interpolate(
          localFrame,
          [durationInFrames - fadeOutFrames, durationInFrames],
          [1, 0],
          {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.38, 0, 0.2, 1),
          },
        )
      : 1;
  const opacity = maxOpacity * fadeIn * fadeOut;

  const progress = interpolate(localFrame, [0, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 0.61, 0.36, 1),
  });
  const scale = scaleFrom + (scaleTo - scaleFrom) * progress;
  const flipX = mirror ? -1 : 1;

  return (
    <Sequence
      from={fromFrame}
      durationInFrames={durationInFrames}
      premountFor={Math.min(18, Math.max(6, fromFrame))}
    >
      <div
        className="live-clip-layer"
        aria-hidden="true"
        style={{ opacity }}
      >
        <Video
          className="live-clip-video"
          src={staticFile(src)}
          muted
          trimBefore={Math.round(startSec * fps)}
          playbackRate={playbackRate}
          objectFit="cover"
          style={{
            filter,
            transform: `translate3d(${offsetXPct}%, ${offsetYPct}%, 0) scale(${flipX * scale}, ${scale})`,
          }}
        />
        <div className={`live-clip-scrim live-clip-scrim--${scrim}`} />
      </div>
    </Sequence>
  );
};

export const FeatureCopy = ({
  kicker,
  title,
  description,
  exitBeforeCut = false,
}: {
  kicker: string;
  title: string;
  description: string;
  exitBeforeCut?: boolean;
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const downbeat = cutHandleFrames(fps);
  const snareBeat = beatFrame(1, fps);
  const lines = title.split("\n");
  const kickerEntry = easeSnap(frame, 0, downbeat + 0.26 * fps);
  const ruleEntry = easeSnap(
    frame,
    snareBeat - 0.12 * fps,
    snareBeat + 0.24 * fps,
  );
  const bodyEntry = easeSnap(
    frame,
    snareBeat - 0.08 * fps,
    snareBeat + 0.28 * fps,
  );
  const bar = barPulse(frame, fps);

  const exitProgress = exitBeforeCut
    ? easeInOut(frame, beatFrame(7.55, fps), beatFrame(7.98, fps))
    : 0;

  return (
    <section
      className="feature-copy"
      style={
        exitProgress > 0.005
          ? {
              opacity: 1 - exitProgress,
              transform: `translate3d(0, ${-18 * exitProgress}px, 0)`,
            }
          : undefined
      }
    >
      <div
        className="feature-kicker"
        style={{
          opacity: kickerEntry,
          translate: `0 ${12 * (1 - kickerEntry)}px`,
        }}
      >
        <span
          className="kicker-dot"
          aria-hidden="true"
          style={{ opacity: 0.78 + 0.22 * bar }}
        />
        <span>{kicker}</span>
      </div>
      <h1>
        {lines.map((line, index) => {
          const lineEntry = easeSnap(
            frame,
            index * 3,
            downbeat + (0.32 + index * 0.08) * fps,
          );
          return (
            <span key={line} className="headline-mask">
              <span
                className="headline-line"
                style={{
                  transform: `translate3d(0, ${108 * (1 - lineEntry)}%, 0)`,
                  opacity: 0.25 + 0.75 * lineEntry,
                }}
              >
                {line}
              </span>
            </span>
          );
        })}
      </h1>
      <div className="feature-desc-wrap">
        <span
          className="feature-rule"
          aria-hidden="true"
          style={{
            scale: `1 ${ruleEntry}`,
            opacity: 0.8 + 0.2 * bar,
          }}
        />
        <p
          style={{
            opacity: bodyEntry,
            translate: `0 ${18 * (1 - bodyEntry)}px`,
          }}
        >
          {description}
        </p>
      </div>
    </section>
  );
};

type Screen = {
  name: string;
  label: string;
};

export const Phone = ({
  className,
  screen,
  nextScreen,
  screenOverlay,
  style,
  sheenProgress = 0,
  scanProgress = 0,
  rimBoost = 0,
  blurPx = 0,
}: {
  className: string;
  screen: Screen;
  nextScreen?: Screen & { opacity: number; slideY?: number };
  screenOverlay?: ReactNode;
  style?: CSSProperties;
  sheenProgress?: number;
  scanProgress?: number;
  rimBoost?: number;
  blurPx?: number;
}) => {
  const showSheen = sheenProgress > 0.001 && sheenProgress < 0.999;
  const sheenOpacity = showSheen
    ? 0.42 * Math.sin(Math.PI * sheenProgress) ** 1.3
    : 0;
  const showScan = scanProgress > 0.001 && scanProgress < 0.999;
  const scanOpacity = showScan
    ? 0.78 * Math.sin(Math.PI * scanProgress) ** 0.9
    : 0;

  return (
    <div
      className={`phone ${className}`}
      style={
        {
          ...style,
          filter: blurPx > 0.08 ? `blur(${blurPx.toFixed(2)}px)` : undefined,
          "--rim-boost": rimBoost,
        } as CSSProperties
      }
    >
      <span className="phone-btn phone-btn--rocker" aria-hidden="true" />
      <span className="phone-btn phone-btn--power" aria-hidden="true" />
      <span className="phone-earpiece" aria-hidden="true" />
      <span className="phone-contact-shadow" aria-hidden="true" />

      <div className="phone-screen">
        <Img
          src={staticFile(`product/${screen.name}.webp`)}
          alt={screen.label}
        />
        {nextScreen && (
          <Img
            src={staticFile(`product/${nextScreen.name}.webp`)}
            alt={nextScreen.label}
            style={{
              opacity: nextScreen.opacity,
              translate: nextScreen.slideY
                ? `0 ${nextScreen.slideY}px`
                : undefined,
            }}
          />
        )}
        {screenOverlay}
        {showScan && (
          <div
            className="phone-scan-line"
            aria-hidden="true"
            style={{
              opacity: scanOpacity,
              top: `${18 + 64 * scanProgress}%`,
            }}
          />
        )}
        {showSheen && (
          <div
            className="phone-sheen"
            aria-hidden="true"
            style={{
              opacity: sheenOpacity,
              translate: `${-135 + 270 * sheenProgress}% 0`,
            }}
          />
        )}
      </div>
    </div>
  );
};
