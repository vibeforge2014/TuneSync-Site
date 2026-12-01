import { Audio } from "@remotion/media";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { AbsoluteFill, Easing, staticFile, useVideoConfig } from "remotion";
import { Closing } from "./scenes/Closing";
import { Karaoke } from "./scenes/Karaoke";
import { Library } from "./scenes/Library";
import { Listening } from "./scenes/Listening";
import { Opening } from "./scenes/Opening";
import { Sources } from "./scenes/Sources";
import { chapterSeconds, cutHandleFrames } from "./timing";
import {
  depthSlide,
  spatialPrism,
  squirclePortal,
  studioTrack,
  waveformWipe,
} from "./transitions";

type ProductIntroProps = {
  soundtrack?: "tech" | "low-tide-lantern";
  hideCopy?: boolean;
};

export const ProductIntro = ({
  soundtrack = "tech",
  hideCopy = false,
}: ProductIntroProps) => {
  const usesLowTide = soundtrack === "low-tide-lantern";
  const { fps } = useVideoConfig();
  const handle = cutHandleFrames(fps);
  const trackTiming = linearTiming({
    durationInFrames: 2 * handle,
    easing: Easing.bezier(0.58, 0, 0.22, 1),
  });
  const snapTiming = linearTiming({
    durationInFrames: 2 * handle,
    easing: Easing.bezier(0.76, 0, 0.24, 1),
  });
  const silkTiming = linearTiming({
    durationInFrames: 2 * handle,
    easing: Easing.bezier(0.65, 0, 0.25, 1),
  });

  return (
    <AbsoluteFill
      className={hideCopy ? "film-clean-plate" : undefined}
      style={{
        background:
          "radial-gradient(ellipse 65% 65% at 50% 50%, #19121a 0%, #07080c 72%)",
      }}
    >
      <Audio
        name={
          usesLowTide
            ? "Low Tide Lantern · 120 BPM"
            : "科技感轻快电音 · 120 BPM"
        }
        src={staticFile(
          usesLowTide
            ? "product/low-tide-lantern-preview.wav"
            : "product/score-tech.mp3",
        )}
        premountFor={fps}
      />
      <TransitionSeries>
        <TransitionSeries.Sequence
          name="TuneSync"
          durationInFrames={chapterSeconds * fps + handle}
          premountFor={fps}
        >
          <Opening />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={studioTrack({ direction: "left" })}
          timing={trackTiming}
        />
        <TransitionSeries.Sequence
          name="接入音乐来源"
          durationInFrames={chapterSeconds * fps + 2 * handle}
          premountFor={fps}
        >
          <Sources />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={depthSlide({ direction: "left" })}
          timing={trackTiming}
        />
        <TransitionSeries.Sequence
          name="扫描与整理"
          durationInFrames={chapterSeconds * fps + 2 * handle}
          premountFor={fps}
        >
          <Library />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={spatialPrism({ angleDeg: 56 })}
          timing={snapTiming}
        />
        <TransitionSeries.Sequence
          name="无损播放与歌词"
          durationInFrames={chapterSeconds * fps + 2 * handle}
          premountFor={fps}
        >
          <Listening />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={waveformWipe({ amplitude: 68 })}
          timing={silkTiming}
        />
        <TransitionSeries.Sequence
          name="K 歌录音"
          durationInFrames={chapterSeconds * fps + 2 * handle}
          premountFor={fps}
        >
          <Karaoke />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={squirclePortal({ startSize: 180 })}
          timing={snapTiming}
        />
        <TransitionSeries.Sequence
          name="片尾"
          durationInFrames={chapterSeconds * fps + handle}
          premountFor={fps}
        >
          <Closing />
        </TransitionSeries.Sequence>
      </TransitionSeries>
    </AbsoluteFill>
  );
};
