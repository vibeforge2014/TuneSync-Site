import { Composition, Folder } from "remotion";
import { ProductIntro } from "./Composition";
import { Closing } from "./scenes/Closing";
import { Karaoke } from "./scenes/Karaoke";
import { Library } from "./scenes/Library";
import { Listening } from "./scenes/Listening";
import { Opening } from "./scenes/Opening";
import { Sources } from "./scenes/Sources";

export const RemotionRoot = () => (
  <>
    <Composition
      id="TuneSync-Intro"
      component={ProductIntro}
      durationInFrames={720}
      fps={30}
      width={1920}
      height={1080}
    />
    <Composition
      id="TuneSync-Low-Tide-Lantern"
      component={ProductIntro}
      durationInFrames={720}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{ soundtrack: "low-tide-lantern" }}
    />
    <Folder name="Scenes">
      <Composition
        id="Opening"
        component={Opening}
        durationInFrames={126}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="Sources"
        component={Sources}
        durationInFrames={132}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="Library"
        component={Library}
        durationInFrames={132}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="Listening"
        component={Listening}
        durationInFrames={132}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="Karaoke"
        component={Karaoke}
        durationInFrames={132}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="Closing"
        component={Closing}
        durationInFrames={126}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="TuneSync-Flow-Clean"
        component={ProductIntro}
        defaultProps={{ hideCopy: true }}
        durationInFrames={720}
        fps={30}
        width={1920}
        height={1080}
      />
    </Folder>
  </>
);
