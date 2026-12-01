import type {
  TransitionPresentation,
  TransitionPresentationComponentProps,
} from "@remotion/transitions";
import { AbsoluteFill } from "remotion";

const W = 1920;
const H = 1080;

/* -------------------------------------------------------------------------- */
/* 1. Studio Track Pan — Directional horizontal shutter motion blur pan       */
/* -------------------------------------------------------------------------- */
type TrackProps = {
  direction?: "left" | "right";
};

const StudioTrackPresentation = ({
  children,
  presentationDirection,
  presentationProgress,
  passedProps,
}: TransitionPresentationComponentProps<TrackProps>) => {
  const isEntering = presentationDirection === "entering";
  const p = presentationProgress;
  const dir = passedProps.direction === "right" ? 1 : -1;
  const seamX = dir === -1 ? (1 - p) * W : p * W;

  // 180-degree shutter directional horizontal motion blur (X-only, zero Y blur)
  const velocity = Math.sin(Math.PI * p) ** 1.25;
  const blurX = 16 * velocity;
  const filterId = isEntering ? "track-mblur-in" : "track-mblur-out";
  const tx = isEntering ? -dir * (1 - p) * W : dir * p * W;
  const edgeOpacity = Math.sin(Math.PI * p) ** 0.78;

  return (
    <AbsoluteFill>
      {blurX > 0.4 && (
        <svg
          width="0"
          height="0"
          style={{ position: "absolute" }}
          aria-hidden="true"
        >
          <defs>
            <filter id={filterId} x="-5%" y="0%" width="110%" height="100%">
              <feGaussianBlur
                in="SourceGraphic"
                stdDeviation={`${blurX.toFixed(2)} 0`}
              />
            </filter>
          </defs>
        </svg>
      )}
      <AbsoluteFill
        style={{
          transform: `translate3d(${tx.toFixed(1)}px, 0, 0)`,
          filter: blurX > 0.4 ? `url(#${filterId})` : undefined,
          willChange: "transform",
        }}
      >
        {children}
      </AbsoluteFill>
      {isEntering && edgeOpacity > 0.01 && (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            top: 0,
            left: seamX - 24,
            width: 48,
            height: "100%",
            opacity: edgeOpacity,
            background:
              "linear-gradient(90deg, transparent 0%, #ff7a522a 35%, #fff2eaee 50%, #ff9d7e30 65%, transparent 100%)",
            mixBlendMode: "screen",
            pointerEvents: "none",
          }}
        />
      )}
    </AbsoluteFill>
  );
};

export const studioTrack = (
  props: TrackProps = {},
): TransitionPresentation<TrackProps> => ({
  component: StudioTrackPresentation,
  props,
});

/* -------------------------------------------------------------------------- */
/* 2. Spatial Depth Relay — Parallax depth push with directional blur         */
/* -------------------------------------------------------------------------- */
type DepthSlideProps = {
  direction?: "left" | "right";
};

const DepthSlidePresentation = ({
  children,
  presentationDirection,
  presentationProgress,
  passedProps,
}: TransitionPresentationComponentProps<DepthSlideProps>) => {
  const isEntering = presentationDirection === "entering";
  const p = presentationProgress;
  const fromRight = passedProps.direction !== "right";

  if (!isEntering) {
    const tx = (fromRight ? -1 : 1) * p * 500;
    const scale = 1 - 0.06 * p;
    const dim = 1 - 0.44 * p;
    return (
      <AbsoluteFill
        style={{
          transform: `translate3d(${tx.toFixed(1)}px, 0, 0) scale(${scale.toFixed(4)})`,
          filter: dim < 0.995 ? `brightness(${dim.toFixed(3)})` : undefined,
          willChange: "transform",
        }}
      >
        {children}
      </AbsoluteFill>
    );
  }

  const velocity = Math.sin(Math.PI * p) ** 1.25;
  const blurX = 13 * velocity;
  const tx = (fromRight ? 1 : -1) * (1 - p) * W;
  const edgeX = fromRight ? (1 - p) * W : p * W;
  const edgeOpacity = Math.sin(Math.PI * p) ** 0.72;

  return (
    <AbsoluteFill>
      {blurX > 0.4 && (
        <svg
          width="0"
          height="0"
          style={{ position: "absolute" }}
          aria-hidden="true"
        >
          <defs>
            <filter id="depth-mblur-in" x="-5%" y="0%" width="110%" height="100%">
              <feGaussianBlur
                in="SourceGraphic"
                stdDeviation={`${blurX.toFixed(2)} 0`}
              />
            </filter>
          </defs>
        </svg>
      )}
      <AbsoluteFill
        style={{
          transform: `translate3d(${tx.toFixed(1)}px, 0, 0)`,
          boxShadow: fromRight
            ? "-48px 0 96px rgba(0, 0, 0, 0.76)"
            : "48px 0 96px rgba(0, 0, 0, 0.76)",
          filter: blurX > 0.4 ? "url(#depth-mblur-in)" : undefined,
          willChange: "transform",
        }}
      >
        {children}
      </AbsoluteFill>
      {edgeOpacity > 0.01 && (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            top: 0,
            left: edgeX - 22,
            width: 44,
            height: "100%",
            opacity: edgeOpacity,
            background:
              "linear-gradient(90deg, transparent 0%, #ff7a5228 34%, #fff2eaee 50%, #ff9d7e34 66%, transparent 100%)",
            mixBlendMode: "screen",
            pointerEvents: "none",
          }}
        />
      )}
    </AbsoluteFill>
  );
};

export const depthSlide = (
  props: DepthSlideProps = {},
): TransitionPresentation<DepthSlideProps> => ({
  component: DepthSlidePresentation,
  props,
});

/* -------------------------------------------------------------------------- */
/* 3. Spatial Prism Fold — Mathematically joined 3D glass hinge turn          */
/* -------------------------------------------------------------------------- */
type PrismProps = {
  angleDeg?: number;
};

const SpatialPrismPresentation = ({
  children,
  presentationDirection,
  presentationProgress,
  passedProps,
}: TransitionPresentationComponentProps<PrismProps>) => {
  const isEntering = presentationDirection === "entering";
  const p = presentationProgress;
  const maxAngle = passedProps.angleDeg ?? 54;
  const seamX = (1 - p) * W;

  if (!isEntering) {
    const shade = 1 - 0.44 * p;
    return (
      <AbsoluteFill
        style={{
          transformOrigin: "100% 50%",
          transform: `perspective(2400px) translate3d(${-p * W}px, 0, 0) rotateY(${-p * maxAngle}deg)`,
          filter: shade < 0.995 ? `brightness(${shade.toFixed(3)})` : undefined,
        }}
      >
        {children}
      </AbsoluteFill>
    );
  }

  const shade = 0.68 + 0.32 * p;
  const spineOpacity = Math.sin(Math.PI * p) ** 0.72;

  return (
    <AbsoluteFill>
      <AbsoluteFill
        style={{
          transformOrigin: "0% 50%",
          transform: `perspective(2400px) translate3d(${seamX}px, 0, 0) rotateY(${(1 - p) * maxAngle}deg)`,
          filter: shade < 0.995 ? `brightness(${shade.toFixed(3)})` : undefined,
        }}
      >
        {children}
      </AbsoluteFill>
      {spineOpacity > 0.01 && (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            top: 0,
            left: seamX - 18,
            width: 36,
            height: "100%",
            opacity: spineOpacity,
            background:
              "linear-gradient(90deg, transparent 0%, #ff7f5838 38%, #ffe7dc 50%, #ff9c7d38 62%, transparent 100%)",
            mixBlendMode: "screen",
            pointerEvents: "none",
          }}
        />
      )}
    </AbsoluteFill>
  );
};

export const spatialPrism = (
  props: PrismProps = {},
): TransitionPresentation<PrismProps> => ({
  component: SpatialPrismPresentation,
  props,
});

/* -------------------------------------------------------------------------- */
/* 4. Waveform Wipe — Silky live OLED oscilloscope soundwave contour cut      */
/* -------------------------------------------------------------------------- */
type WaveformProps = {
  amplitude?: number;
};

const WaveformWipePresentation = ({
  children,
  presentationDirection,
  presentationProgress,
  passedProps,
}: TransitionPresentationComponentProps<WaveformProps>) => {
  const isEntering = presentationDirection === "entering";
  const p = presentationProgress;
  const maxAmp = passedProps.amplitude ?? 64;

  if (!isEntering) {
    return (
      <AbsoluteFill
        style={{
          transform: `scale(${1 + 0.025 * p})`,
          filter:
            p > 0.02 ? `brightness(${(1 - 0.25 * p).toFixed(3)})` : undefined,
        }}
      >
        {children}
      </AbsoluteFill>
    );
  }

  const samples = 160;
  const baseY = H + 70 - p * (H + 140);
  const env = Math.sin(Math.PI * p);
  const amp = maxAmp * env;

  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= samples; i++) {
    const nx = i / samples;
    const x = nx * W;
    const envelopeX = 0.28 + 0.72 * Math.sin(Math.PI * nx);
    const wave =
      0.56 * Math.sin(nx * 10.5 + p * 7.2) +
      0.29 * Math.sin(nx * 23.0 - p * 11.5) +
      0.15 * Math.cos(nx * 37.5 + p * 15.0);
    const y = baseY + amp * envelopeX * wave;
    pts.push([x, y]);
  }

  const waveLine = pts
    .map(
      ([x, y], idx) =>
        `${idx === 0 ? "M" : "L"} ${x.toFixed(1)},${y.toFixed(1)}`,
    )
    .join(" ");
  const clipPolygon = `${waveLine} L ${W},${H + 120} L 0,${H + 120} Z`;

  return (
    <AbsoluteFill>
      <svg
        width="0"
        height="0"
        style={{ position: "absolute" }}
        aria-hidden="true"
      >
        <defs>
          <clipPath id="waveform-wipe-clip" clipPathUnits="userSpaceOnUse">
            <path d={clipPolygon} />
          </clipPath>
        </defs>
      </svg>
      <AbsoluteFill style={{ clipPath: "url(#waveform-wipe-clip)" }}>
        <AbsoluteFill
          style={{
            transform: `translate3d(0, ${20 * (1 - p)}px, 0)`,
          }}
        >
          {children}
        </AbsoluteFill>
      </AbsoluteFill>
      {env > 0.01 && (
        <svg
          viewBox={`0 0 ${W} ${H}`}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            pointerEvents: "none",
          }}
        >
          <path
            d={waveLine}
            fill="none"
            stroke="#ff7c62"
            strokeWidth={16}
            opacity={0.3 * env}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={waveLine}
            fill="none"
            stroke="#ffe8de"
            strokeWidth={2.8}
            opacity={0.94 * env}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </AbsoluteFill>
  );
};

export const waveformWipe = (
  props: WaveformProps = {},
): TransitionPresentation<WaveformProps> => ({
  component: WaveformWipePresentation,
  props,
});

/* -------------------------------------------------------------------------- */
/* 5. Squircle Portal — TuneSync App-Icon squircle morph blooming into finale */
/* -------------------------------------------------------------------------- */
type SquircleProps = {
  startSize?: number;
};

const SquirclePortalPresentation = ({
  children,
  presentationDirection,
  presentationProgress,
  passedProps,
}: TransitionPresentationComponentProps<SquircleProps>) => {
  const isEntering = presentationDirection === "entering";
  const p = presentationProgress;
  const startSize = passedProps.startSize ?? 180;

  if (!isEntering) {
    return (
      <AbsoluteFill
        style={{
          transform: `scale(${1 + 0.05 * p})`,
          filter:
            p > 0.02
              ? `blur(${(3.5 * p).toFixed(2)}px) brightness(${(1 - 0.2 * p).toFixed(3)})`
              : undefined,
        }}
      >
        {children}
      </AbsoluteFill>
    );
  }

  const eased = p ** 1.08;
  const curW = startSize + (W - startSize) * eased;
  const curH = startSize + (H - startSize) * eased;
  const vx = (W - curW) / 2;
  const vy = (H - curH) / 2;
  const radius = Math.max(0, 48 * (1 - eased) ** 1.35);
  const rimOpacity = Math.sin(Math.PI * p) ** 0.72;
  const innerScale = 0.78 + 0.22 * eased;

  return (
    <AbsoluteFill>
      <AbsoluteFill
        style={{
          clipPath: `inset(${vy.toFixed(1)}px ${vx.toFixed(1)}px round ${radius.toFixed(1)}px)`,
        }}
      >
        <AbsoluteFill style={{ transform: `scale(${innerScale})` }}>
          {children}
        </AbsoluteFill>
      </AbsoluteFill>
      {rimOpacity > 0.01 && (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            left: vx,
            top: vy,
            width: curW,
            height: curH,
            borderRadius: radius,
            border: "2px solid #ff8c67",
            boxShadow:
              "0 0 34px rgba(255, 134, 96, 0.48), inset 0 0 20px rgba(255, 180, 148, 0.28)",
            opacity: rimOpacity,
            boxSizing: "border-box",
            pointerEvents: "none",
          }}
        />
      )}
    </AbsoluteFill>
  );
};

export const squirclePortal = (
  props: SquircleProps = {},
): TransitionPresentation<SquircleProps> => ({
  component: SquirclePortalPresentation,
  props,
});
