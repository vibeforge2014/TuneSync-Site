import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { chapterSeconds, cutHandleFrames } from "./timing";

export const ChapterLight = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const chapter = chapterSeconds * fps;
  const midpoint = Math.round(frame / chapter);
  const offset = (frame - midpoint * chapter) / fps;
  const halfSpan = (cutHandleFrames(fps) + 1.5) / fps;
  if (midpoint < 1 || midpoint > 5 || Math.abs(offset) >= halfSpan) {
    return null;
  }
  const linear = (offset + halfSpan) / (2 * halfSpan);
  const sweep = Easing.bezier(0.76, 0, 0.24, 1)(linear);
  const envelope = Math.sin(Math.PI * linear);
  const flash = envelope ** 2.6;
  const isFinaleCut = midpoint === 5;

  return (
    <AbsoluteFill
      className={`chapter-light${isFinaleCut ? " chapter-light--finale" : ""}`}
      aria-hidden="true"
    >
      <div
        className="chapter-light-flash"
        style={{ opacity: (isFinaleCut ? 0.56 : 0.34) * flash }}
      />
      <div
        className="chapter-light-flare"
        style={{
          opacity: (isFinaleCut ? 0.85 : 0.92) * flash,
          scale: `${0.7 + 0.65 * envelope} 1`,
        }}
      />
      <div
        className="chapter-light-beam"
        style={{
          left: `${-18 + 136 * sweep}%`,
          opacity: (isFinaleCut ? 0.58 : 0.78) * envelope ** 1.4,
        }}
      />
    </AbsoluteFill>
  );
};
