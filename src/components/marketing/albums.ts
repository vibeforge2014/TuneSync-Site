import type { Motif } from "./CoverArt";

/**
 * The demo library shared by the Library cover flow and the player deck.
 * Titles, artists and track names are localized in `home.crate.albums`;
 * `palette` is the colour the player backdrop takes from each sleeve.
 */
export const SHELF: { motif: Motif; year: number; accent: string; palette: [string, string, string]; durations: string[] }[] = [
  { motif: "sun", year: 2024, accent: "#d9805c", palette: ["#d9805c", "#3a4a49", "#5a3a2a"], durations: ["3:42", "4:05", "3:18", "4:31"] },
  { motif: "waves", year: 2019, accent: "#8fd3dc", palette: ["#1f6f86", "#8fd3dc", "#123543"], durations: ["4:12", "3:36", "2:58", "5:04"] },
  { motif: "rings", year: 2021, accent: "#b4a6f0", palette: ["#6b5bbd", "#f0643c", "#251f3b"], durations: ["3:27", "4:19", "3:51", "4:44"] },
  { motif: "stripes", year: 2018, accent: "#d9ed83", palette: ["#f0643c", "#b9ce4f", "#3a3a16"], durations: ["2:49", "3:11", "3:33", "3:02"] },
  { motif: "number", year: 2016, accent: "#efe9dc", palette: ["#8f8778", "#f0643c", "#2a2723"], durations: ["3:58", "4:26", "3:40", "5:12"] },
  { motif: "dots", year: 2022, accent: "#e7e3d6", palette: ["#5f6670", "#a9a28f", "#24272a"], durations: ["3:05", "4:48", "3:22", "4:01"] },
  { motif: "blocks", year: 2015, accent: "#f0643c", palette: ["#2f5d50", "#f0643c", "#c9b98f"], durations: ["4:33", "3:14", "2:47", "3:56"] },
  { motif: "vinyl", year: 2026, accent: "#e8875e", palette: ["#e8875e", "#4a3226", "#24170f"], durations: ["18:20", "17:45", "1:12", "2:30"] },
];

/** "3:42" → 222 */
export const seconds = (mmss: string) => {
  const [m, s] = mmss.split(":").map(Number);
  return m * 60 + s;
};
