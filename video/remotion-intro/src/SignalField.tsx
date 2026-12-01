import type { CSSProperties } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { barPulse, beatPulse, closingMusicEnergy, sceneBeat } from "./timing";

const angle = (degrees: number) => (degrees * Math.PI) / 180;
const rings = [244, 326, 408, 490];

export const SignalField = ({ id }: { id: string }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const startsOnBeat = id === "opening";
  const isClosing = id === "closing";
  const seconds = frame / fps;
  const energy = isClosing ? closingMusicEnergy(frame, fps) : 1;
  const bar = barPulse(frame, fps, startsOnBeat) * energy;
  const beat = Math.max(0, sceneBeat(frame, fps, startsOnBeat));
  const barProgress = (beat % 4) / 4;
  const rippleOpacity =
    energy * (1 - barProgress) ** 2.4 * (startsOnBeat ? 0.34 : 0.22);
  const rippleRadius = 230 + 320 * (1 - (1 - barProgress) ** 2.4);
  const glowId = `signal-${id}`;
  // Smooth, dignified rotation — no nervous per-beat scale jitter
  const rotation = isClosing
    ? -52 + Math.min(seconds, 3.6) * 11
    : -52 + seconds * 16;

  return (
    <svg
      className="signal-field"
      viewBox="0 0 1200 1200"
      aria-hidden="true"
      style={{
        scale: 1 + 0.028 * (1 - Math.exp(-seconds * 0.9)),
      }}
    >
      <defs>
        <linearGradient id={glowId} x1="0" x2="1" y1="1" y2="0">
          <stop stopColor="currentColor" stopOpacity="0.04" />
          <stop offset="0.6" stopColor="currentColor" stopOpacity="0.56" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.14" />
        </linearGradient>
      </defs>
      <g transform="translate(600 600)" fill="none">
        {rings.map((radius, index) => (
          <circle
            key={radius}
            r={radius}
            stroke="currentColor"
            strokeWidth={index === 2 ? 1.5 : 1}
            opacity={index === 2 ? 0.2 + bar * 0.08 : 0.1}
          />
        ))}
        {rippleOpacity > 0.01 && (
          <circle
            r={rippleRadius}
            stroke="currentColor"
            strokeWidth={1.6 * (1 - barProgress) + 0.5}
            opacity={rippleOpacity}
          />
        )}
        {Array.from({ length: 60 }, (_, tick) => {
          const radians = angle(tick * 6);
          const major = tick % 5 === 0;
          const inside = major ? 526 : 534;
          return (
            <line
              key={tick}
              x1={Math.cos(radians) * inside}
              y1={Math.sin(radians) * inside}
              x2={Math.cos(radians) * 542}
              y2={Math.sin(radians) * 542}
              stroke="currentColor"
              strokeWidth={major ? 1.8 : 1}
              opacity={major ? 0.32 + bar * 0.14 : 0.1}
            />
          );
        })}
        <g transform={`rotate(${rotation})`}>
          <circle
            r="408"
            pathLength="100"
            stroke={`url(#${glowId})`}
            strokeWidth={2.2 + bar * 1.1}
            strokeDasharray="17 83"
          />
          <circle
            cx="408"
            cy="0"
            r={3 + bar * 1.8}
            fill="currentColor"
            opacity={0.85}
          />
        </g>
      </g>
    </svg>
  );
};

export const Spectrum = ({
  variant = "listening",
  boost = 0,
}: {
  variant?: "listening" | "karaoke";
  boost?: number;
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const seconds = frame / fps;
  const pulse = beatPulse(frame, fps, false);
  const bar = barPulse(frame, fps, false);
  const barCount = variant === "listening" ? 64 : 48;
  const maxAmp = variant === "listening" ? 196 : 138;

  return (
    <div className={`spectrum spectrum--${variant}`} aria-hidden="true">
      {Array.from({ length: barCount }, (_, idx) => {
        const ratio = (idx + 1) / (barCount + 1);
        const envelope = Math.sin(Math.PI * ratio) ** 0.78;
        const primary = Math.abs(Math.sin(idx * 0.44 + seconds * 4.4));
        const harmonic = Math.abs(Math.cos(idx * 0.25 - seconds * 6.8));
        const wave = 0.22 + 0.56 * primary + 0.22 * harmonic;
        const height =
          7 +
          maxAmp *
            envelope *
            wave *
            (0.48 + 0.26 * pulse + 0.2 * bar + 0.28 * boost);
        return (
          <i
            key={idx}
            style={
              {
                "--amplitude": height,
                opacity:
                  (variant === "listening" ? 0.32 : 0.24) +
                  0.46 * wave * (0.76 + 0.24 * pulse),
              } as CSSProperties
            }
          />
        );
      })}
    </div>
  );
};
