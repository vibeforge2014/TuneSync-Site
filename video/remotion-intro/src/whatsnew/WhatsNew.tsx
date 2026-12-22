import { Audio } from "@remotion/media";
import { AbsoluteFill, staticFile } from "remotion";
import { Aurora } from "./Aurora";
import {
  Album,
  AlbumCaption,
  Artist,
  Offset,
  Opening,
  Outro,
  Recognize,
  Screens,
  Words,
} from "./Chapters";
import { Connect, Scrape, Servers, Vocal } from "./Core";
import { Lines } from "./Lines";

/**
 * TuneSync 宣传片：59 秒 · 60fps · 100 BPM。
 * 先讲核心功能（直连、媒体服务器、刮削、歌词、人声分离），1.0.33 的新功能带「新」标。背景是 App 的主题极光。
 */
export const WhatsNew = () => (
  <AbsoluteFill
    lang="zh-Hans"
    style={{
      fontFamily: '"SF Pro Display", -apple-system, "PingFang SC", sans-serif',
    }}
  >
    <Audio src={staticFile("whatsnew/score.wav")} />
    <Aurora />
    <Connect />
    <Servers />
    <Scrape />
    <Recognize />
    <Album />
    <Words />
    <Vocal />
    <Artist />
    <Screens />
    <Offset />
    <AlbumCaption />
    <Lines />
    <Opening />
    <Outro />
  </AbsoluteFill>
);
