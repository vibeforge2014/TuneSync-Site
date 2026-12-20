import { useCurrentFrame } from "remotion";
import { useStage } from "./copy";
import { ICON, PORTRAIT_SCALE } from "./pose";
import { BEAT, clamp01, ease, lerp, rand, sp } from "./timeline";

// App 演示曲库的 8 张矢量封面（StoreAlbumArtwork.swift 的同一套画法），片头与录屏里的封面一致。
const PALETTES: [number[], number[]][] = [
  [[0.2, 0.25, 0.26], [0.8, 0.51, 0.36]],
  [[0.28, 0.35, 0.3], [0.79, 0.76, 0.6]],
  [[0.24, 0.31, 0.37], [0.62, 0.72, 0.75]],
  [[0.55, 0.46, 0.33], [0.91, 0.81, 0.59]],
  [[0.25, 0.4, 0.42], [0.78, 0.83, 0.73]],
  [[0.43, 0.31, 0.28], [0.83, 0.69, 0.59]],
  [[0.32, 0.35, 0.44], [0.72, 0.73, 0.79]],
  [[0.24, 0.26, 0.25], [0.78, 0.75, 0.57]],
];
const rgb = (c: number[], dark = 0) =>
  `rgb(${c.map((v) => Math.round(v * (1 - dark) * 255)).join(",")})`;

const RIDGES = PALETTES.map((_, index) =>
  [0, 1, 2, 3, 4].map((layer) => {
    let d = "M0,100";
    for (let step = 0; step <= 40; step++) {
      const x = (step / 40) * 100;
      const phase = (x / 100) * Math.PI * (1.4 + (index % 3) * 0.8);
      const y =
        100 * (0.48 + layer * 0.105) +
        Math.sin(phase + layer * 0.7 + index) * 9;
      d += ` L${x.toFixed(1)},${y.toFixed(1)}`;
    }
    return `${d} L100,100 Z`;
  }),
);

export const AlbumArt = ({ index, size }: { index: number; size: number }) => {
  const i = index % PALETTES.length;
  const [bg, sun] = PALETTES[i];
  const d = i % 2 === 0 ? 44 : 63;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      <rect width="100" height="100" fill={rgb(bg)} />
      <circle cx="52" cy="33" r={d / 2} fill={rgb(sun)} />
      {RIDGES[i].map((p, layer) => (
        <path key={layer} d={p} fill={rgb(bg, (layer + 1) * 0.13)} />
      ))}
    </svg>
  );
};

// ── 片头：曲库里的封面从四面八方、由远及近飞来，随第 2 小节的心跳一拍一批压进中心，
//    最后一批落定的那一拍压成一张——就是 App 图标。
const N = 36;
const GROUPS = 3; // 落在第 2 小节的前三拍（120 / 150 / 180 帧）
const LAND = { stiffness: 240, damping: 23 };
const SQUEEZE_AT = 4 * BEAT + 2 * BEAT - 8; // 最后一批落地前就开始收拢，第 180 帧（拍点）整摞压平
// 压平后留几帧让人看清「一摞变一张」，然后最上面那张换成图标
export const ICON_AT = 4 * BEAT + 2 * BEAT + 4;

const COVERS = Array.from({ length: N }, (_, i) => {
  const g = i % GROUPS;
  const a = ((i * 7) % N / N + (rand(i * 3.1) - 0.5) * 0.05) * Math.PI * 2;
  return {
    art: i,
    // 外圈先到、内圈后到会显得在「吸」，所以每批的起始半径都覆盖整个画面
    a,
    r: 0.55 + rand(i * 5.7) * 0.75,
    z: -2600 + rand(i * 7.3) * 2100,
    rz: (rand(i * 9.1) - 0.5) * 70,
    ry: (rand(i * 2.3) - 0.5) * 60,
    appear: rand(i * 4.9) * 80,
    // 提前约 18 帧起飞，弹簧落定刚好压在拍点上
    land: 4 * BEAT + g * BEAT - 18 + rand(i * 6.1) * 5,
    jx: (rand(i * 8.3) - 0.5) * 26,
    jy: (rand(i * 1.7) - 0.5) * 26,
    jr: (rand(i * 3.9) - 0.5) * 16,
  };
}).sort((p, q) => p.land - q.land);

export const CoverConverge = () => {
  const f = useCurrentFrame();
  const { W, H, P } = useStage();
  if (f > ICON_AT + 8) return null;
  const size = ICON * (P ? PORTRAIT_SCALE : 1);
  const spread = Math.max(W, H);
  const drift = ease(f, 0, 4 * BEAT + 3 * BEAT); // 第 1 小节缓慢被吸近
  const squeeze = f >= SQUEEZE_AT ? sp(f, SQUEEZE_AT, { stiffness: 420, damping: 28 }) : 0;
  const swap = clamp01((f - ICON_AT) / 6);
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        perspective: 2400,
        transformStyle: "preserve-3d",
        opacity: 1 - swap,
      }}
    >
      {COVERS.map((c, k) => {
        const appear = ease(f, c.appear, c.appear + 50);
        if (appear <= 0) return null;
        const q = f >= c.land ? sp(f, c.land, LAND) : 0;
        const pull = 1 - 0.22 * drift;
        const fx = Math.cos(c.a) * c.r * spread * pull;
        const fy = Math.sin(c.a) * c.r * spread * pull * 0.62;
        const fz = c.z + 500 * drift;
        const tight = 1 - squeeze;
        // 压平时不管是否还在飞，一律收进中心：最后一拍必须是「一张」
        const x = lerp(fx, c.jx, q) * tight;
        const y = lerp(fy, c.jy, q) * tight;
        const z = lerp(lerp(fz, k * 0.6, q), k * 0.6, squeeze);
        const rz = lerp(c.rz * (1 - 0.3 * drift), c.jr, q) * tight;
        const ry = lerp(c.ry, 0, q) * tight;
        // 远处的封面更暗，像从黑暗里浮出来
        const light = lerp(0.35 + 0.65 * clamp01((fz + 2600) / 2400), 1, q);
        return (
          <div
            key={c.art}
            style={{
              position: "absolute",
              left: W / 2 - size / 2,
              top: H / 2 - size / 2,
              width: size,
              height: size,
              borderRadius: size * 0.227,
              overflow: "hidden",
              opacity: appear,
              transform: `translate3d(${x}px, ${y}px, ${z}px) rotateY(${ry}deg) rotateZ(${rz}deg)`,
              filter: light < 0.99 ? `brightness(${light})` : undefined,
              boxShadow: `0 ${20 * q}px ${60 * q}px rgba(0,0,0,${0.16 * q})`,
            }}
          >
            <AlbumArt index={c.art} size={size} />
          </div>
        );
      })}
    </div>
  );
};
