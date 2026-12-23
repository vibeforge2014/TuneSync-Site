/**
 * The marks the gather scene draws in points, in the order of SOURCES. They say
 * which servers TuneSync connects to; each belongs to its owner.
 *
 * WebDAV and SMB are protocols. WebDAV uses the community's cloud mark, SMB the
 * mark of Samba, its open implementation. Local files get a plain folder.
 */
export type Mark = {
  /** viewBox: x, y, width, height */
  box: [number, number, number, number];
  draw: (c: CanvasRenderingContext2D) => void;
};

const TAU = Math.PI * 2;
const path = (d: string) => (c: CanvasRenderingContext2D) => c.fill(new Path2D(d));
const dot = (c: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
};
/** Everything drawn inside `cut` is removed instead of added. */
const cut = (c: CanvasRenderingContext2D, draw: () => void) => {
  c.globalCompositeOperation = "destination-out";
  draw();
  c.globalCompositeOperation = "source-over";
};

const MARKS: Mark[] = [
  // WebDAV: a cloud with the letters knocked out.
  {
    box: [0, 0, 398, 242],
    draw(c) {
      dot(c, 214, 108.5, 108.5);
      dot(c, 307, 151, 91);
      dot(c, 110, 165, 74);
      c.fillRect(110, 140, 197, 102);
      c.fill(new Path2D("M0 242 L52 203 L120 242Z"));
      cut(c, () => {
        c.font = 'italic 900 100px "Helvetica Neue", Arial, sans-serif';
        c.textBaseline = "alphabetic";
        const width = c.measureText("DAV").width;
        c.save();
        c.translate(98, 203);
        c.scale(242 / width, 118 / 71);
        c.fillText("DAV", 0, 0);
        c.restore();
      });
    },
  },
  // Samba
  {
    box: [0, 45.81, 1024, 932.39],
    draw: path(
      "M910.86,45.81v67.23H204.87c-38.51,0-66.84,9.65-85.08,28.8-18.24,19.15-27.3,48.55-27.3,88.45v326.76c0,12.25,2.75,21.42,8.35,27.46,5.6,5.88,14.32,8.79,26.14,8.79h628.77c18.72,0,31.84,4.22,39.33,12.74,8.11,8.52,12.08,22.97,12.08,43.28v46.36c0,20.25-3.99,34.57-12.08,43.06-7.47,8.49-20.66,12.74-39.33,12.74H113.14v-68.54L0,830.56l113.14,147.64v-68.54h713.79c48.72,0,84.79-12.02,107.87-36.25,23.08-24.23,34.49-61.57,34.49-112.04v-192.23c0-46.46-10.62-80.96-31.86-103.26-21.24-22.92-54.24-34.27-99.08-34.27H306.04c-18.05,0-31.24-4.25-39.33-12.74-8.09-8.49-12.08-22.81-12.08-43.06v-46.14c0-20.25,3.99-34.79,12.08-43.28,8.09-8.49,21.28-12.74,39.33-12.74h604.82v67.23l113.14-147.42-113.14-147.64Z",
    ),
  },
  // Plex: the chevron
  { box: [4.68, 0, 14.64, 24], draw: path("M11.643 0H4.68l7.679 12L4.68 24h6.963l7.677-12-7.677-12") },
  // Navidrome: a record with two pairs of groove arcs
  {
    box: [0, 0, 256, 256],
    draw(c) {
      dot(c, 128, 128, 126);
      cut(c, () => {
        dot(c, 128, 128, 45);
        c.lineWidth = 11;
        c.lineCap = "round";
        for (const r of [73.8, 97])
          for (const from of [0.06, Math.PI + 0.06]) {
            c.beginPath();
            c.arc(128, 128, r, from, from + Math.PI / 2 - 0.12);
            c.stroke();
          }
      });
      dot(c, 128, 128, 15);
    },
  },
  // Jellyfin
  {
    box: [0, 0, 24, 24],
    draw: path(
      "M12 .002C8.826.002-1.398 18.537.16 21.666c1.56 3.129 22.14 3.094 23.682 0C25.384 18.573 15.177 0 12 0zm7.76 18.949c-1.008 2.028-14.493 2.05-15.514 0C3.224 16.9 9.92 4.755 12.003 4.755c2.081 0 8.77 12.166 7.759 14.196zM12 9.198c-1.054 0-4.446 6.15-3.93 7.189.518 1.04 7.348 1.027 7.86 0 .511-1.027-2.874-7.19-3.93-7.19z",
    ),
  },
  // Emby
  {
    box: [0, 0, 24, 24],
    draw: path(
      "M11.041 0c-.007 0-1.456 1.43-3.219 3.176L4.615 6.352l.512.513.512.512-2.819 2.791L0 12.961l1.83 1.848c1.006 1.016 2.438 2.46 3.182 3.209l1.351 1.359.508-.496c.28-.273.515-.498.524-.498.008 0 1.266 1.264 2.794 2.808L12.97 24l.187-.182c.23-.225 5.007-4.95 5.717-5.656l.52-.516-.502-.513c-.276-.282-.5-.52-.496-.53.003-.009 1.264-1.26 2.802-2.783 1.538-1.522 2.8-2.776 2.803-2.785.005-.012-3.617-3.684-6.107-6.193L17.65 4.6l-.505.505c-.279.278-.517.501-.53.497-.013-.005-1.27-1.267-2.793-2.805A449.655 449.655 0 0011.041 0zM9.223 7.367c.091.038 7.951 4.608 7.957 4.627.003.013-1.781 1.056-3.965 2.32a999.898 999.898 0 01-3.996 2.307c-.019.006-.026-1.266-.026-4.629 0-3.7.007-4.634.03-4.625Z",
    ),
  },
  // Synology Audio Station: a card in a stack, with a note knocked out
  {
    box: [0, 0, 512, 400],
    draw(c) {
      for (const [x, y, w, h, r] of [[6, 30, 62, 340, 14], [444, 30, 62, 340, 14], [82, 0, 348, 400, 34]]) {
        c.beginPath();
        c.roundRect(x, y, w, h, r);
        c.fill();
      }
      cut(c, () => {
        c.fill(new Path2D("M211 126Q211 113 223 110L334 88Q346 86 346 98V246H330V156Q330 142 316 145L240 160Q226 163 226 177V270H211Z"));
        for (const [x, y] of [[186, 284], [306, 263]]) {
          c.beginPath();
          c.ellipse(x, y, 41, 28, -0.12, 0, TAU);
          c.fill();
        }
      });
    },
  },
  // Local files
  {
    box: [0, 0, 100, 80],
    draw(c) {
      c.fill(new Path2D("M8 0H36L46 11H92Q100 11 100 19V72Q100 80 92 80H8Q0 80 0 72V8Q0 0 8 0Z"));
      cut(c, () => c.fillRect(0, 23, 100, 4.5));
    },
  },
];

/** Brand colours, nudged only as far as each background needs. `tip` ends a gradient. */
export const MARK_INKS: { dark: string; light: string; tip?: { dark: string; light: string } }[] = [
  { dark: "#7389f2", light: "#4b62d6" },
  { dark: "#a9bbae", light: "#5f7566" },
  { dark: "#e5a00d", light: "#cc8a00" },
  { dark: "#2b98ff", light: "#0074e0" },
  { dark: "#b866d2", light: "#9a4cb5", tip: { dark: "#00a4dc", light: "#008fc2" } },
  { dark: "#58bf50", light: "#3c9a35" },
  { dark: "#a4d62c", light: "#6f9a10" },
  { dark: "#f0643c", light: "#d94f28" },
];

const GRID = 220;

/**
 * Rasterise every mark once and return samplers over its filled area, in −1…1 (y up).
 * The promo film samples the same marks, at a finer grid.
 */
export function markSamplers(marks: Mark[] = MARKS, grid = GRID) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = grid;
  const c = canvas.getContext("2d", { willReadFrequently: true })!;

  return marks.map(({ box: [x, y, w, h], draw }) => {
    const scale = (grid - 4) / Math.max(w, h);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, grid, grid);
    c.setTransform(scale, 0, 0, scale, grid / 2 - (x + w / 2) * scale, grid / 2 - (y + h / 2) * scale);
    draw(c);
    const alpha = c.getImageData(0, 0, grid, grid).data;
    const on = (i: number, j: number) => alpha[(j * grid + i) * 4 + 3] > 127;
    const area: number[] = [];
    const edge: number[] = [];
    for (let j = 1; j < grid - 1; j++)
      for (let i = 1; i < grid - 1; i++) {
        if (!on(i, j)) continue;
        area.push(i, j);
        if (!on(i - 1, j) || !on(i + 1, j) || !on(i, j - 1) || !on(i, j + 1)) edge.push(i, j);
      }
    return {
      /** Half the mark's height, for placing its label. */
      half: h / Math.max(w, h),
      /** A third of the points trace the outline, so the mark stays crisp at small sizes. */
      sample(rand: () => number): [number, number] {
        const from = rand() < 0.34 ? edge : area;
        const k = Math.floor((rand() * from.length) / 2) * 2;
        return [((from[k] + rand()) / grid) * 2 - 1, 1 - ((from[k + 1] + rand()) / grid) * 2];
      },
    };
  });
}
