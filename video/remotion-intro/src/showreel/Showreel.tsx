import { Audio } from "@remotion/media";
import { AbsoluteFill } from "remotion";
import { Backdrop, Finish, SCORE } from "./Backdrop";
import { COPY, LangContext, type Lang } from "./copy";
import { Recognize, Studio } from "./Features";
import { Hero } from "./Hero";
import {
  ExplodeTitle,
  FONT,
  Lyrics,
  MontageWords,
  Opening,
  Outro,
  PlayerTitle,
  SourcesReel,
  Stems,
} from "./Overlays";

/**
 * TuneSync Showreel：42 秒 · 1920×1080 · 60fps · 120 BPM。
 * 全片只有一个主体（App 图标 ⇄ iPhone），所有镜头都是它的姿态变化；
 * 画面节点与 scripts/showreel-music.swift 合成的原创配乐逐拍对齐。
 */
export const Showreel = ({ lang = "zh" }: { lang?: Lang }) => (
  <LangContext.Provider value={lang}>
    <AbsoluteFill
      style={{ background: "#060505", fontFamily: FONT }}
      lang={COPY[lang].htmlLang}
    >
      <Audio src={SCORE} />
      <Backdrop />
      <MontageWords />
      <Opening />
      <Stems />
      <AbsoluteFill
        style={{ perspective: 2400, transformStyle: "preserve-3d" }}
      >
        <Hero />
      </AbsoluteFill>
      <ExplodeTitle />
      <SourcesReel />
      <PlayerTitle />
      <Lyrics />
      <Studio />
      <Recognize />
      <Outro />
      <Finish />
    </AbsoluteFill>
  </LangContext.Provider>
);
