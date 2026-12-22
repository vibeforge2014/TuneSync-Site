/** One record in `home.crate.albums`, localized. `cover` picks its sleeve below. */
export type Album = { cover: Cover; title: string; artist: string; tracks: string[] };

export type Cover = keyof typeof SLEEVES;

/**
 * The demo library shared by the Library cover flow, the player deck and the
 * live lyrics: real, public-domain works behind public-domain paintings
 * (sources in IMAGES.md). `year` is the year of the work; `palette` is the
 * colour the player backdrop takes from the sleeve.
 */
export const SLEEVES = {
  farewell: { year: 1915, accent: "#d9877c", palette: ["#c9766c", "#bfa394", "#6d5a50"], durations: ["2:46", "1:58", "2:14", "2:37"] },
  "danny-boy": { year: 1913, accent: "#8fb0dc", palette: ["#4f78b0", "#7f9a5a", "#8d8372"], durations: ["3:24", "3:41", "4:52", "3:05"] },
  moonlight: { year: 1802, accent: "#d3a050", palette: ["#59604f", "#a87f3e", "#343a35"], durations: ["5:24", "2:10", "7:05", "2:55"] },
  seasons: { year: 1725, accent: "#e59a63", palette: ["#6c6aa3", "#d98352", "#4d4468"], durations: ["3:32", "2:48", "5:05", "3:19"] },
  guqin: { year: 1425, accent: "#d2b49f", palette: ["#a38672", "#c46a52", "#4b423b"], durations: ["7:36", "4:52", "6:30", "8:08"] },
  greensleeves: { year: 1580, accent: "#c5c268", palette: ["#878244", "#4d6b2f", "#2c3320"], durations: ["3:12", "3:28", "4:01", "2:56"] },
  "swan-lake": { year: 1877, accent: "#d2c04c", palette: ["#97892f", "#a65c33", "#2f2b20"], durations: ["2:58", "1:34", "7:05", "2:02"] },
  nocturnes: { year: 1832, accent: "#8fc3dc", palette: ["#2f7490", "#7fb0c6", "#1c2a35"], durations: ["4:31", "5:28", "4:10", "5:52"] },
  danube: { year: 1867, accent: "#a5cfae", palette: ["#4f8a80", "#a9a14a", "#2c4a46"], durations: ["10:12", "11:45", "6:02", "10:55"] },
  "la-mer": { year: 1905, accent: "#d8c39e", palette: ["#2b4c80", "#c9b48c", "#17243f"], durations: ["8:52", "6:48", "7:55"] },
} as const;

/** "3:42" → 222 */
export const seconds = (mmss: string) => {
  const [m, s] = mmss.split(":").map(Number);
  return m * 60 + s;
};
