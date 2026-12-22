import type { CSSProperties, ReactNode } from "react";
import { Img, staticFile } from "remotion";
import { AlbumArt } from "../showreel/Covers";
import { clamp01, lerp } from "./timeline";

export const Sym = ({
  n,
  x,
  y,
  s,
  o = 1,
}: {
  n: string;
  x: number;
  y: number;
  s: number;
  o?: number;
}) => (
  <Img
    src={staticFile(`whatsnew/sym/${n}.png`)}
    style={{
      position: "absolute",
      left: x - s / 2,
      top: y - s / 2,
      width: s,
      height: s,
      opacity: o,
    }}
  />
);

/** 设备外框：children 用点坐标绘制，整体按 scale 放大 */
export const Device = ({
  w,
  h,
  radius,
  scale,
  cx,
  cy,
  rot = 0,
  crease = 0,
  children,
  style,
}: {
  w: number;
  h: number;
  radius: number;
  scale: number;
  cx: number;
  cy: number;
  rot?: number;
  crease?: number;
  children: ReactNode;
  style?: CSSProperties;
}) => {
  const b = 11;
  return (
    <div
      style={{
        position: "absolute",
        left: cx - w / 2,
        top: cy - h / 2,
        width: w,
        height: h,
        transform: `scale(${scale}) rotate(${rot}deg)`,
        ...style,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: -b,
          borderRadius: radius + b,
          background: "#060606",
          boxShadow:
            "0 0 0 2.5px #56504b, 0 0 0 3.5px #1b1918, 0 50px 90px rgba(110,44,26,.3), 0 14px 30px rgba(60,24,14,.22)",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: radius,
          overflow: "hidden",
        }}
      >
        {children}
        {crease > 0.01 && (
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: 0,
              bottom: 0,
              width: 120,
              marginLeft: -60,
              opacity: crease,
              background:
                "linear-gradient(90deg, transparent, rgba(0,0,0,.5) 46%, rgba(255,255,255,.18) 52%, transparent)",
            }}
          />
        )}
      </div>
    </div>
  );
};

// 四种真实布局（点坐标），按 1.0.33 在 iPhone / Duo / iPad 上的实机截图量取
type Layout = {
  w: number;
  h: number;
  radius: number;
  cover: [number, number, number];
  title: [number, number, number];
  artist: [number, number, number];
  heart: [number, number, number];
  prog: [number, number, number];
  ctl: number[];
  ctlY: number;
  play: number;
  lyr: [number, number, number, number];
  clip: [number, number];
  chev: [number, number];
  more: [number, number];
  pill: [number, number, number];
  seg: [number, number, number, number];
};
export const LAYOUTS = {
  phone: {
    w: 402,
    h: 874,
    radius: 58,
    cover: [22, 125, 42],
    title: [78, 126, 15],
    artist: [78, 147, 13],
    heart: [366, 146, 0],
    prog: [28, 374, 581],
    ctl: [62, 126, 201, 276, 340],
    ctlY: 668,
    play: 60,
    lyr: [25, 262, 30, 104],
    clip: [200, 556],
    chev: [40, 91],
    more: [362, 91],
    pill: [216, 356, 91],
    seg: [112, 290, 784, 44],
  },
  duoWide: {
    w: 951,
    h: 669,
    radius: 50,
    cover: [95, 91, 256],
    title: [27, 379, 21],
    artist: [27, 408, 15],
    heart: [397, 402, 24],
    prog: [27, 419, 455],
    ctl: [84, 146, 223, 300, 362],
    ctlY: 523,
    play: 60,
    lyr: [472, 200, 35, 92],
    clip: [70, 590],
    chev: [40, 38],
    more: [827, 38],
    pill: [576, 790, 38],
    seg: [695, 838, 600, 48],
  },
  duoTall: {
    w: 669,
    h: 951,
    radius: 50,
    cover: [44, 298, 256],
    title: [22, 588, 21],
    artist: [22, 617, 15],
    heart: [302, 611, 24],
    prog: [22, 324, 664],
    ctl: [33, 95, 172, 249, 311],
    ctlY: 732,
    play: 60,
    lyr: [369, 330, 31, 92],
    clip: [150, 850],
    chev: [40, 110],
    more: [628, 110],
    pill: [376, 592, 110],
    seg: [505, 647, 882, 48],
  },
  pad: {
    w: 1376,
    h: 1032,
    radius: 34,
    cover: [124, 222, 455],
    title: [93, 722, 24],
    artist: [93, 754, 16],
    heart: [590, 741, 26],
    prog: [93, 611, 796],
    ctl: [212, 275, 352, 429, 492],
    ctlY: 865,
    play: 60,
    lyr: [728, 300, 40, 122],
    clip: [80, 960],
    chev: [44, 61],
    more: [1332, 61],
    pill: [1082, 1292, 61],
    seg: [1204, 1342, 979, 48],
  },
} satisfies Record<string, Layout>;
export type LayoutName = keyof typeof LAYOUTS;

const mix = (a: Layout, b: Layout, t: number): Layout => {
  const m = (x: unknown, y: unknown): unknown =>
    Array.isArray(x)
      ? x.map((v, i) => m(v, (y as unknown[])[i]))
      : lerp(x as number, y as number, t);
  return Object.fromEntries(
    Object.keys(a).map((k) => [
      k,
      m(a[k as keyof Layout], b[k as keyof Layout]),
    ]),
  ) as Layout;
};

export type LyricClock = { cur: number; sweep: number };
const LYRICS = [
  "晚风经过窗前",
  "把这一刻留在耳边",
  "街灯照亮回家的路",
  "脚步跟着旋律向前",
  "想说的话还在心间",
  "下一首歌慢慢听见",
  "楼下的小店还亮着灯",
  "你把耳机轻轻戴上",
  "远处的列车穿过夜色",
  "留下慢慢散开的回声",
  "让这一段旋律陪着你",
];

const text = (x: number, y: number, size: number, o = 1): CSSProperties => ({
  position: "absolute",
  left: x,
  top: y - size * 0.1,
  fontSize: size,
  lineHeight: 1.2,
  color: `rgba(255,255,255,${o})`,
  whiteSpace: "nowrap",
});

/** 歌词区：滚动连续（cur 为小数行号），当前行逐字扫光，唱完的行淡出 */
const LyricColumn = ({ L, clock }: { L: Layout; clock: LyricClock }) => {
  const [x, y0, size, gap] = L.lyr;
  const [c0, c1] = L.clip;
  const active = Math.round(clock.cur);
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        WebkitMaskImage: `linear-gradient(180deg, transparent ${c0}px, #000 ${c0 + 50}px, #000 ${c1 - 110}px, transparent ${c1}px)`,
      }}
    >
      {LYRICS.map((t, i) => {
        const d = i - clock.cur;
        if (d < -1.6 || d > 8) return null;
        const n = [...t].length;
        const near = clamp01(1 - Math.abs(d));
        const o = d < 0 ? clamp01(1 + d * 1.3) : lerp(0.5 - d * 0.03, 1, near);
        return (
          <div
            key={t}
            style={{
              position: "absolute",
              left: x,
              top: y0 + d * gap - size * 0.6,
              fontSize: size,
              fontWeight: 600,
              lineHeight: 1.2,
              whiteSpace: "nowrap",
              opacity: o,
              transformOrigin: "0 50%",
              transform: `scale(${0.93 + 0.07 * near})`,
              filter:
                Math.abs(d) > 1.2
                  ? `blur(${Math.min(3.4, (Math.abs(d) - 1.2) * 1.5)}px)`
                  : undefined,
            }}
          >
            {[...t].map((ch, k) => {
              const p = i === active ? clamp01(clock.sweep * n - k) : 0;
              const e = p * 130 - 15;
              return (
                <span
                  key={k}
                  style={{
                    position: "relative",
                    display: "inline-block",
                    transform: `translateY(${-p * 1.6}px)`,
                  }}
                >
                  <span
                    style={{
                      color: `rgba(255,255,255,${i === active ? 0.42 : 1})`,
                    }}
                  >
                    {ch}
                  </span>
                  {p > 0 && (
                    <span
                      style={{
                        position: "absolute",
                        inset: 0,
                        color: "#fff",
                        WebkitMaskImage:
                          p < 1
                            ? `linear-gradient(90deg,#000 ${e}%,transparent ${e + 22}%)`
                            : undefined,
                      }}
                    >
                      {ch}
                    </span>
                  )}
                </span>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};

/** 播放器：在两种布局之间按 t 连续过渡 */
export const playerLayout = (a: LayoutName, b: LayoutName, t: number) =>
  mix(LAYOUTS[a] as Layout, LAYOUTS[b] as Layout, t);

export const Player = ({
  a,
  b,
  t,
  clock,
  seconds,
}: {
  a: LayoutName;
  b: LayoutName;
  t: number;
  clock: LyricClock;
  seconds: number;
}) => {
  const L = playerLayout(a, b, t);
  const T = clamp01(t);
  const w = (n: LayoutName) => (a === n ? 1 - T : 0) + (b === n ? T : 0);
  const phone = w("phone");
  const duo = w("duoWide") + w("duoTall");
  const pad = w("pad");
  const wide = 1 - phone;
  const [p0, p1, py] = L.prog;
  const frac = seconds / 180;
  const mmss = (v: number) =>
    `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, "0")}`;
  const [s0, s1, sy, sh] = L.seg;
  const segX = [0.2, 0.5, 0.8].map((k) => lerp(s0, s1, k));
  const circle = (x: number, y: number) => (
    <div
      style={{
        position: "absolute",
        left: x - 21,
        top: y - 21,
        width: 42,
        height: 42,
        borderRadius: 21,
        background: "rgba(255,255,255,.14)",
        opacity: wide,
      }}
    />
  );
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background:
          "linear-gradient(180deg,#38231a 0%,#46281c 34%,#2b1a13 62%,#0e0b0a 90%)",
      }}
    >
      <LyricColumn L={L} clock={clock} />
      {/* 状态栏：iPhone / Duo / iPad 各有各的位置 */}
      <div style={{ opacity: phone }}>
        <div
          style={{
            position: "absolute",
            left: 140,
            top: 14,
            width: 122,
            height: 36,
            borderRadius: 18,
            background: "#000",
          }}
        />
        <div style={{ ...text(56, 24, 17), fontWeight: 600 }}>9:41</div>
        <Sym n="cellularbars" x={304} y={33} s={19} />
        <Sym n="wifi" x={327} y={33} s={18} />
        <Sym n="battery.100percent" x={353} y={33} s={27} />
        <div
          style={{ ...text(0, 84, 14, 0.8), width: 402, textAlign: "center" }}
        >
          正在播放
        </div>
      </div>
      <div style={{ opacity: duo }}>
        <div
          style={{
            ...text(
              L.w - (w("duoTall") > 0.5 ? 122 : 66),
              w("duoTall") > 0.5 ? 40 : 32,
              17,
            ),
            fontWeight: 600,
          }}
        >
          9:41
        </div>
        <Sym n="wifi" x={L.w - 48} y={w("duoTall") > 0.5 ? 49 : 78} s={22} />
      </div>
      <div style={{ opacity: pad }}>
        <div style={{ ...text(28, 10, 14), fontWeight: 600 }}>9:41</div>
        <Sym n="wifi" x={L.w - 62} y={18} s={17} />
        <Sym n="battery.100percent" x={L.w - 34} y={18} s={25} />
      </div>
      {circle(...L.chev)}
      {circle(...L.more)}
      <Sym n="chevron.down" x={L.chev[0]} y={L.chev[1]} s={18} />
      <Sym n="ellipsis" x={L.more[0]} y={L.more[1]} s={18} />
      <div
        style={{
          position: "absolute",
          left: L.pill[0],
          width: L.pill[1] - L.pill[0],
          top: L.pill[2] - 20,
          height: 40,
          borderRadius: 20,
          background: "rgba(255,255,255,.1)",
          opacity: wide,
        }}
      >
        <Sym n="airplay.audio" x={30} y={20} s={19} />
        <Sym
          n="speaker.wave.2.fill"
          x={L.pill[1] - L.pill[0] - 30}
          y={20}
          s={19}
        />
      </div>
      <div
        style={{
          position: "absolute",
          left: L.cover[0],
          top: L.cover[1],
          width: L.cover[2],
          height: L.cover[2],
          borderRadius: 9,
          overflow: "hidden",
          boxShadow: "0 14px 34px rgba(0,0,0,.35)",
        }}
      >
        <AlbumArt index={0} size={L.cover[2]} />
      </div>
      <div style={{ ...text(...L.title), fontWeight: 600 }}>晚风</div>
      <div style={text(L.artist[0], L.artist[1], L.artist[2], 0.7)}>顾遥</div>
      <div
        style={{
          filter:
            "brightness(0) saturate(100%) invert(56%) sepia(54%) saturate(1700%) hue-rotate(325deg)",
        }}
      >
        <Sym n="heart.fill" x={L.heart[0]} y={L.heart[1]} s={L.heart[2]} />
      </div>
      <div
        style={{
          position: "absolute",
          left: p0,
          width: p1 - p0,
          top: py,
          height: 4.5,
          borderRadius: 3,
          background: "rgba(255,255,255,.24)",
        }}
      >
        <div
          style={{
            width: `${frac * 100}%`,
            height: "100%",
            borderRadius: 3,
            background: "#fff",
          }}
        />
      </div>
      <div
        style={{
          ...text(p0, py + 14, 12, 0.6),
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {mmss(seconds)}
      </div>
      <div
        style={{
          ...text(p1 - 60, py + 14, 12, 0.6),
          width: 60,
          textAlign: "right",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        −{mmss(180 - seconds)}
      </div>
      {["shuffle", "backward.fill", "", "forward.fill", "infinity"].map(
        (n, i) =>
          n ? (
            <Sym
              key={n}
              n={n}
              x={L.ctl[i]}
              y={L.ctlY}
              s={i % 4 ? 38 : 24}
              o={i % 4 ? 1 : 0.7}
            />
          ) : null,
      )}
      <div
        style={{
          position: "absolute",
          left: L.ctl[2] - L.play / 2,
          top: L.ctlY - L.play / 2,
          width: L.play,
          height: L.play,
          borderRadius: "50%",
          background: "#fff",
        }}
      >
        <div style={{ filter: "invert(1)" }}>
          <Sym n="pause.fill" x={L.play / 2} y={L.play / 2} s={27} />
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          left: s0,
          width: s1 - s0,
          top: sy - sh / 2,
          height: sh,
          borderRadius: sh / 2,
          background: "rgba(255,255,255,.1)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: segX[1] - sh / 2 + 3,
          top: sy - sh / 2 + 3,
          width: sh - 6,
          height: sh - 6,
          borderRadius: sh / 2,
          background: "#fff",
        }}
      />
      <Sym n="mic.fill" x={segX[0]} y={sy} s={18} />
      <div style={{ filter: "invert(1)" }}>
        <Sym n="quote.bubble.fill" x={segX[1]} y={sy} s={19} />
      </div>
      <Sym n="list.bullet" x={segX[2]} y={sy} s={18} />
    </div>
  );
};
