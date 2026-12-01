import { Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { beatFrame, cutHandleFrames } from "../timing";
import { AppIcon, easeCinema, easeSnap, Stage } from "../visuals";

export const Closing = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Beat 0 (20.00s): gallery crane settle
  const brandEntry = easeSnap(frame, 0, beatFrame(1.1, fps));
  // Beat 1 (20.50s): "已上架 App Store" locks in cleanly
  const snare = beatFrame(1, fps);
  const actionEntry = easeSnap(frame, snare - 0.14 * fps, snare + 0.24 * fps);
  // Gentle serene settle into the final chord decay
  const settle = easeCinema(frame, beatFrame(1.5, fps), beatFrame(6.5, fps));

  return (
    <Stage scene="closing" cameraScale={1 + 0.025 * (1 - settle)}>
      <section className="closing-copy">
        <div
          className="closing-brand"
          style={{
            opacity: 0.65 + 0.35 * brandEntry,
            scale: 1.07 - 0.07 * brandEntry,
            translate: `0 ${18 * (1 - brandEntry)}px`,
          }}
        >
          <AppIcon className="closing-icon" />
          <h1>TuneSync</h1>
          <p
            style={{
              opacity: actionEntry,
              translate: `0 ${10 * (1 - actionEntry)}px`,
            }}
          >
            已上架 App Store
          </p>
        </div>
        <Img
          className="closing-store-badge"
          src={staticFile("product/app-store-download-zh-cn.svg")}
          alt="App Store 下载"
          style={{
            visibility:
              frame >= 2 * cutHandleFrames(fps) ? "visible" : "hidden",
          }}
        />
      </section>
    </Stage>
  );
};
