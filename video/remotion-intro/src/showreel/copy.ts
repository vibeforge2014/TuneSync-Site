import { createContext, useContext } from "react";
import { staticFile, useVideoConfig } from "remotion";

export type Lang = "zh" | "en";

export const LangContext = createContext<Lang>("zh");
export const useLang = () => useContext(LangContext);

/** 录屏素材按语言分目录：中文在 showreel/，英文在 showreel/en/；图标、配乐等共用 */
export const media = (lang: Lang, path: string) =>
  staticFile(`showreel/${lang === "en" ? "en/" : ""}${path}`);
export const shared = (path: string) => staticFile(`showreel/${path}`);

type Copy = {
  htmlLang: string;
  explode: { lines: [string, string]; accent: string; size: number };
  sourcesLead: string;
  sources: string[];
  player: { left: string; right: string; size: number };
  /**
   * 与录屏里正在唱的两句一致（演示数据里的原创歌词），按词切分。
   * weights 是每个词的演唱时长比例：扫光按词推进、唱多久扫多久，而不是按字数平均。
   * byWord：英文词之间留空格、整词点亮；中文词内逐字填充。
   */
  lyrics: {
    lines: [string[], string[]];
    weights: [number[], number[]];
    byWord: boolean;
    size: number;
  };
  stems: {
    vocals: string;
    backing: string;
    labelSize: number;
    headline: [string, string];
  };
  studio: { title: string; size: number; modules: string[] };
  recognize: {
    lines: [string, string];
    accent: string;
    size: number;
    file: string;
    fields: [string, string][];
  };
  montage: { words: string[]; size: number };
};

export const COPY: Record<Lang, Copy> = {
  zh: {
    htmlLang: "zh-Hans",
    explode: {
      lines: ["把你的音乐，", "集中到一处。"],
      accent: "集中",
      size: 118,
    },
    sourcesLead: "接入你的",
    sources: [
      "WebDAV",
      "Plex",
      "Subsonic",
      "Navidrome",
      "Jellyfin",
      "Emby",
      "Synology",
      "本地文件夹",
    ],
    player: { left: "会呼吸的", right: "播放器", size: 128 },
    lyrics: {
      lines: [
        ["脚步", "跟着", "旋律", "向前"],
        ["想说的话", "还在", "心间"],
      ],
      weights: [
        [1, 1.2, 0.9, 1.7],
        [1.6, 0.8, 1.5],
      ],
      byWord: false,
      size: 150,
    },
    stems: {
      vocals: "人声",
      backing: "伴奏",
      labelSize: 72,
      headline: ["本机人声分离", "一键 K 歌"],
    },
    studio: {
      title: "口袋里的录音棚",
      size: 104,
      modules: ["压缩", "去齿音", "均衡", "响度匹配"],
    },
    recognize: {
      lines: ["没有标签的歌，", "听一段就认出。"],
      accent: "听一段",
      size: 92,
      file: "Track 07.flac",
      fields: [
        ["标题", "晚风"],
        ["艺人", "顾遥"],
        ["专辑", "晚风"],
        ["流派", "独立流行"],
      ],
    },
    montage: {
      words: [
        "首页",
        "推荐",
        "唱片架",
        "播放器",
        "切歌",
        "歌词",
        "K 歌",
        "录音棚",
      ],
      size: 400,
    },
  },
  en: {
    htmlLang: "en",
    explode: {
      lines: ["Your music,", "all in one place."],
      accent: "one place",
      size: 96,
    },
    sourcesLead: "Connect your",
    sources: [
      "WebDAV",
      "Plex",
      "Subsonic",
      "Navidrome",
      "Jellyfin",
      "Emby",
      "Synology",
      "Local folders",
    ],
    player: { left: "Feel the", right: "beat.", size: 128 },
    lyrics: {
      lines: [
        ["Every", "step", "becomes", "a", "song"],
        ["Let", "the", "quiet", "settle", "in"],
      ],
      weights: [
        [1, 1.1, 1.3, 0.5, 1.8],
        [0.8, 0.5, 1.4, 1.2, 1.7],
      ],
      byWord: true,
      size: 116,
    },
    stems: {
      vocals: "Vocals",
      backing: "Instrumental",
      labelSize: 58,
      headline: ["On-device vocal separation", "Karaoke in one tap"],
    },
    studio: {
      title: "A studio in your pocket",
      size: 84,
      modules: ["Compressor", "De-esser", "EQ", "Loudness match"],
    },
    recognize: {
      lines: ["Untagged song?", "One listen. Named."],
      accent: "One listen.",
      size: 92,
      file: "Track 07.flac",
      fields: [
        ["Title", "Evening Drift"],
        ["Artist", "Arden Vale"],
        ["Album", "Evening Drift"],
        ["Genre", "Indie Pop"],
      ],
    },
    montage: {
      words: [
        "Home",
        "For You",
        "Shelf",
        "Player",
        "Swipe",
        "Lyrics",
        "Karaoke",
        "Studio",
      ],
      size: 300,
    },
  },
};

export const useCopy = () => COPY[useLang()];

/** 舞台尺寸与方向（9:16 竖屏时 portrait = true） */
export const useStage = () => {
  const { width, height } = useVideoConfig();
  return { W: width, H: height, P: height > width };
};
