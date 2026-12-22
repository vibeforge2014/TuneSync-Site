import {
  AbsoluteFill,
  Easing,
  Img,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { AlbumArt } from "../showreel/Covers";
import { ACCENT } from "./Aurora";
import { INK, SUB } from "./Lines";
import { Device, LAYOUTS, Sym } from "./Player";
import {
  at,
  BEAT,
  type Chapter,
  clamp01,
  lerp,
  ramp,
  SNAP,
  SOFT,
  sp,
  useStage,
} from "./timeline";

// 核心功能四段：直连 WebDAV、媒体服务器、刮削整理、端侧人声分离。
const MONO = '"SF Mono", ui-monospace, Menlo, monospace';
const SHADOW = "0 24px 50px rgba(120,50,30,.18), 0 4px 10px rgba(60,24,14,.08)";
const leave = (f: number, next: Chapter) =>
  ramp(f, at(next) - 20, at(next) - 2, Easing.bezier(0.6, 0, 0.9, 0.5));

/** 浅色底上的 SF Symbol：素材是白色，反相成墨色 */
const Dark = (p: {
  n: string;
  x: number;
  y: number;
  s: number;
  o?: number;
}) => (
  <div style={{ filter: "invert(1)" }}>
    <Sym {...p} />
  </div>
);

const SONGS = [
  { name: "晚风", art: 0 },
  { name: "山间来信", art: 1 },
  { name: "雨后的街道", art: 6 },
  { name: "日光慢行", art: 3 },
  { name: "海边的清晨", art: 4 },
  { name: "远山", art: 2 },
];

// ───────── 直连 WebDAV：歌从 NAS 沿着连线流进手机 ─────────
const land = (i: number) => at("dav", 4 + i * 0.5);
const Library = ({ f }: { f: number }) => {
  const linked = sp(f, at("dav", 2.5), SNAP);
  const mini = sp(f, at("dav", 6), SOFT);
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        color: INK,
        background:
          "linear-gradient(180deg,#f6cbb9 0%,#f9dcc6 14%,#f9ebe3 32%,#f8f7f6 52%)",
      }}
    >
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
      <div
        style={{
          position: "absolute",
          left: 56,
          top: 22,
          fontSize: 17,
          fontWeight: 600,
        }}
      >
        9:41
      </div>
      <Dark n="cellularbars" x={304} y={33} s={19} />
      <Dark n="wifi" x={327} y={33} s={18} />
      <Dark n="battery.100percent" x={353} y={33} s={27} />
      <div
        style={{
          position: "absolute",
          left: 22,
          top: 82,
          fontSize: 34,
          fontWeight: 700,
        }}
      >
        资料库
      </div>
      <div
        style={{
          position: "absolute",
          left: 20,
          right: 20,
          top: 142,
          height: 66,
          borderRadius: 20,
          background: "rgba(255,255,255,.78)",
          boxShadow: "inset 0 0 0 .75px rgba(120,60,40,.12)",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 13,
            top: 13,
            width: 40,
            height: 40,
            borderRadius: 11,
            background: ACCENT,
          }}
        >
          <Sym n="externaldrive.fill" x={20} y={20} s={23} />
        </div>
        <div
          style={{
            position: "absolute",
            left: 66,
            top: 11,
            fontSize: 16,
            fontWeight: 600,
          }}
        >
          家里的 NAS
        </div>
        <div
          style={{
            position: "absolute",
            left: 66,
            top: 34,
            fontSize: 13,
            color: SUB,
          }}
        >
          WebDAV · {linked > 0.5 ? "已连接" : "连接中…"}
        </div>
        <div
          style={{
            position: "absolute",
            right: 18,
            top: 27,
            width: 12,
            height: 12,
            borderRadius: 6,
            background: linked > 0.5 ? "#34b76a" : "rgba(28,24,22,.2)",
            transform: `scale(${1 + 0.6 * Math.sin(clamp01(linked) * Math.PI)})`,
          }}
        />
      </div>
      {SONGS.map((s, i) => {
        const p = sp(f, land(i), SNAP);
        if (p <= 0) return null;
        return (
          <div
            key={s.name}
            style={{
              position: "absolute",
              left: 20,
              right: 20,
              top: 226 + i * 80,
              height: 72,
              borderRadius: 18,
              background: "rgba(255,255,255,.72)",
              opacity: clamp01(p * 2),
              transform: `scale(${0.92 + 0.08 * p})`,
            }}
          >
            <div
              style={{
                position: "absolute",
                left: 9,
                top: 9,
                width: 54,
                height: 54,
                borderRadius: 11,
                overflow: "hidden",
              }}
            >
              <AlbumArt index={s.art} size={54} />
            </div>
            <div
              style={{
                position: "absolute",
                left: 78,
                top: 14,
                fontSize: 17,
                fontWeight: 600,
              }}
            >
              {s.name}
            </div>
            <div
              style={{
                position: "absolute",
                left: 78,
                top: 38,
                fontSize: 13.5,
                color: SUB,
              }}
            >
              顾遥
            </div>
          </div>
        );
      })}
      <div
        style={{
          position: "absolute",
          left: 16,
          right: 16,
          bottom: 26,
          height: 66,
          borderRadius: 33,
          background: "rgba(255,255,255,.96)",
          boxShadow: "0 12px 30px rgba(90,40,24,.22)",
          transform: `translateY(${(1 - mini) * 120}px)`,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 12,
            top: 11,
            width: 44,
            height: 44,
            borderRadius: 22,
            overflow: "hidden",
          }}
        >
          <AlbumArt index={0} size={44} />
        </div>
        <div
          style={{
            position: "absolute",
            left: 70,
            top: 12,
            fontSize: 16,
            fontWeight: 600,
          }}
        >
          晚风
        </div>
        <div
          style={{
            position: "absolute",
            left: 70,
            top: 34,
            fontSize: 13,
            color: SUB,
          }}
        >
          正在播放
        </div>
        {[0, 1, 2, 3].map((i) => {
          const h = 8 + 18 * Math.abs(Math.sin(f * 0.13 + i * 1.3));
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                right: 92 - i * 8,
                top: 33 - h / 2,
                width: 4.5,
                height: h,
                borderRadius: 3,
                background: ACCENT,
              }}
            />
          );
        })}
        <Dark n="pause.fill" x={336} y={33} s={22} />
      </div>
    </div>
  );
};

const Nas = ({
  x,
  y,
  k,
  p,
  f,
}: {
  x: number;
  y: number;
  k: number;
  p: number;
  f: number;
}) => (
  <div
    style={{
      position: "absolute",
      left: x - 120,
      top: y - 150,
      width: 240,
      height: 300,
      transform: `scale(${k * (0.6 + 0.4 * p)})`,
      opacity: clamp01(p * 1.6),
      borderRadius: 34,
      background: "linear-gradient(160deg,#3a302b,#1d1715)",
      boxShadow:
        "0 40px 70px rgba(110,44,26,.32), inset 0 1.5px 0 rgba(255,255,255,.22)",
    }}
  >
    {[0, 1, 2, 3].map((i) => {
      const busy =
        f > at("dav", 2.5)
          ? 0.45 + 0.55 * Math.abs(Math.sin(f * 0.21 + i * 1.9))
          : 0.25;
      return (
        <div
          key={i}
          style={{
            position: "absolute",
            left: 24,
            right: 24,
            top: 26 + i * 56,
            height: 46,
            borderRadius: 11,
            background: "rgba(255,255,255,.09)",
            boxShadow: "inset 0 0 0 1px rgba(255,255,255,.07)",
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 16,
              top: 20,
              width: 92,
              height: 6,
              borderRadius: 3,
              background: "rgba(255,255,255,.2)",
            }}
          />
          <div
            style={{
              position: "absolute",
              right: 16,
              top: 17,
              width: 12,
              height: 12,
              borderRadius: 6,
              background: ACCENT,
              opacity: busy,
              boxShadow: `0 0 ${14 * busy}px ${ACCENT}`,
            }}
          />
        </div>
      );
    })}
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 14,
        textAlign: "center",
        fontSize: 22,
        fontWeight: 700,
        letterSpacing: 3,
        color: "rgba(255,255,255,.7)",
      }}
    >
      NAS
    </div>
  </div>
);

export const Connect = () => {
  const f = useCurrentFrame();
  const { W, H, P } = useStage();
  const s = at("dav");
  if (f < s - 16 || f > at("server")) return null;
  const nas = P ? { x: 215, y: 1190, k: 1.05 } : { x: 1090, y: 570, k: 1 };
  const ph = P ? { x: 725, y: 1335, k: 1.2 } : { x: 1592, y: 552, k: 1.06 };
  const inN = sp(f, s + 0.3 * BEAT, SNAP);
  const inP = sp(f, s - 12, SOFT);
  const out = leave(f, "server");
  const draw = ramp(f, at("dav", 1.5), at("dav", 2.5));
  const a = { x: nas.x + 110 * nas.k, y: nas.y - 60 };
  const b = { x: ph.x - 180 * ph.k, y: ph.y - 130 };
  const c = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - (P ? 190 : 210) };
  const q = (t: number, u: "x" | "y", end = b) =>
    (1 - t) ** 2 * a[u] + 2 * t * (1 - t) * c[u] + t * t * end[u];
  const { w, h, radius } = LAYOUTS.phone;
  const path = `M${a.x},${a.y} Q${c.x},${c.y} ${b.x},${b.y}`;
  return (
    <AbsoluteFill
      style={{
        opacity: 1 - out,
        transform: `translateY(${-out * 100}px)`,
        filter: out > 0.01 ? `blur(${out * 14}px)` : undefined,
      }}
    >
      <svg width={W} height={H} style={{ position: "absolute" }}>
        <path
          d={path}
          fill="none"
          stroke={ACCENT}
          strokeWidth={6}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1 1"
          strokeDashoffset={1 - draw}
          opacity={draw > 0 ? 0.55 : 0}
        />
      </svg>
      <Nas {...nas} p={inN} f={f} />
      <Device
        w={w}
        h={h}
        radius={radius}
        scale={ph.k}
        cx={ph.x}
        cy={ph.y + (1 - inP) * H}
        rot={(1 - inP) * 8}
      >
        <Library f={f} />
      </Device>
      {SONGS.map((song, i) => {
        const t = clamp01((f - land(i) + BEAT * 1.1) / (BEAT * 1.1));
        if (t <= 0 || t >= 1) return null;
        const e = Easing.inOut(Easing.quad)(t);
        const row = {
          x: ph.x + (20 + 36 - w / 2) * ph.k,
          y: ph.y + (226 + i * 80 + 36 - h / 2) * ph.k,
        };
        const size = lerp(P ? 104 : 96, 54 * ph.k, e);
        return (
          <div
            key={song.name}
            style={{
              position: "absolute",
              left: q(e, "x", row) - size / 2,
              top: q(e, "y", row) - size / 2,
              width: size,
              height: size,
              borderRadius: size * 0.2,
              overflow: "hidden",
              opacity: clamp01(t * 6),
              transform: `rotate(${(1 - e) * -14}deg) scale(${clamp01(0.3 + t * 4)})`,
              boxShadow: "0 16px 32px rgba(110,44,26,.35)",
            }}
          >
            <AlbumArt index={song.art} size={size} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ───────── 第三方媒体服务器：六家接进同一个 App ─────────
const HOSTS = [
  "Plex",
  "Jellyfin",
  "Navidrome",
  "Emby",
  "Subsonic",
  "Audio Station",
];
export const Servers = () => {
  const f = useCurrentFrame();
  const { W, H, P } = useStage();
  const s = at("server");
  if (f < s - 8 || f > at("scrape")) return null;
  const o = P
    ? { x: 540, y: 1260, rx: 340, ry: 400, k: 1.2 }
    : { x: 1420, y: 540, rx: 330, ry: 350, k: 1.1 };
  const inC = sp(f, s - 6, SNAP);
  const pull = ramp(
    f,
    at("server", 6.6),
    at("server", 7.2),
    Easing.bezier(0.7, 0, 0.9, 0.6),
  );
  const gulp = sp(f, at("server", 7.1), { stiffness: 260, damping: 12 });
  const out = ramp(f, at("scrape") - 14, at("scrape") - 2);
  const size = P ? 250 : 210;
  const pos = HOSTS.map((_, i) => {
    const an = ((-90 + [0, 60, 120, 180, 240, 300][i]) * Math.PI) / 180;
    return {
      x: o.x + Math.cos(an) * o.rx * (1 - pull),
      y:
        o.y + Math.sin(an) * o.ry * (1 - pull) + 5 * Math.sin(f / 26 + i * 1.4),
      p: sp(f, s + (0.5 + i * 0.5) * BEAT - 5, SNAP),
      link: ramp(f, s + (3.6 + i * 0.25) * BEAT, s + (4.2 + i * 0.25) * BEAT),
    };
  });
  return (
    <AbsoluteFill
      style={{
        opacity: 1 - out,
        filter: out > 0.01 ? `blur(${out * 14}px)` : undefined,
      }}
    >
      <svg
        width={W}
        height={H}
        style={{ position: "absolute", opacity: 1 - pull }}
      >
        {pos.map((c, i) => {
          const flow = ((f * 0.022 + i * 0.37) % 1) * 1;
          return (
            <g key={i}>
              <line
                x1={c.x}
                y1={c.y}
                x2={lerp(c.x, o.x, c.link)}
                y2={lerp(c.y, o.y, c.link)}
                stroke={ACCENT}
                strokeWidth={5}
                strokeLinecap="round"
                opacity={c.link > 0 ? 0.5 : 0}
              />
              {c.link >= 1 && (
                <circle
                  cx={lerp(c.x, o.x, flow)}
                  cy={lerp(c.y, o.y, flow)}
                  r={9}
                  fill={ACCENT}
                />
              )}
            </g>
          );
        })}
      </svg>
      {pos.map((c, i) => (
        <div
          key={HOSTS[i]}
          style={{
            position: "absolute",
            left: c.x - 142,
            top: c.y - 43,
            width: 284,
            height: 86,
            borderRadius: 43,
            background: "#fff",
            boxShadow: SHADOW,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 14,
            fontSize: 32,
            fontWeight: 600,
            color: INK,
            whiteSpace: "nowrap",
            opacity: clamp01(c.p * 1.5) * (1 - clamp01(pull * 1.3 - 0.3)),
            transform: `scale(${o.k * (0.6 + 0.4 * c.p) * (1 - 0.7 * pull)})`,
          }}
        >
          <div
            style={{
              width: 14,
              height: 14,
              borderRadius: 7,
              background: c.link > 0.5 ? ACCENT : "rgba(28,24,22,.2)",
            }}
          />
          {HOSTS[i]}
        </div>
      ))}
      <Img
        src={staticFile("whatsnew/icon.png")}
        style={{
          position: "absolute",
          left: o.x - size / 2,
          top: o.y - size / 2,
          width: size,
          height: size,
          borderRadius: size * 0.225,
          opacity: clamp01(inC * 1.5),
          transform: `scale(${(0.6 + 0.4 * inC) * (1 + 0.16 * gulp)})`,
          boxShadow:
            "0 36px 70px rgba(231,111,81,.36), 0 8px 20px rgba(120,34,16,.18)",
        }}
      />
    </AbsoluteFill>
  );
};

// ───────── 刮削整理：乱文件名逐行变成有封面的歌 ─────────
const FILES = [
  {
    raw: "20240817_03.flac",
    name: "远山",
    meta: "顾遥 · 远山 · 2026",
    art: 2,
    r: -3,
    x: -26,
  },
  {
    raw: "未知艺术家 - 音轨 3.mp3",
    name: "山间来信",
    meta: "顾遥 · 山间来信 · 2026",
    art: 1,
    r: 2.2,
    x: 30,
  },
  {
    raw: "final_v2_new.wav",
    name: "雨后的街道",
    meta: "顾遥 · 雨后的街道 · 2025",
    art: 6,
    r: -1.6,
    x: 8,
  },
  {
    raw: "01 - ￥%&.m4a",
    name: "日光慢行",
    meta: "顾遥 · 日光慢行 · 2025",
    art: 3,
    r: 3.2,
    x: -34,
  },
  {
    raw: "副本 (2) 新建.flac",
    name: "海边的清晨",
    meta: "顾遥 · 海边的清晨 · 2025",
    art: 4,
    r: -2.4,
    x: 22,
  },
];
export const Scrape = () => {
  const f = useCurrentFrame();
  const { P } = useStage();
  const s = at("scrape");
  if (f < s - 10 || f > at("name")) return null;
  const g = P
    ? { x: 78, w: 924, y: 800, h: 156, gap: 26 }
    : { x: 1020, w: 790, y: 140, h: 138, gap: 27 };
  const out = leave(f, "name");
  const c = g.h - 28;
  return (
    <AbsoluteFill
      style={{
        opacity: 1 - out,
        transform: `translateY(${-out * 90}px)`,
        filter: out > 0.01 ? `blur(${out * 14}px)` : undefined,
      }}
    >
      {FILES.map((r, i) => {
        const p = sp(f, s + i * 0.3 * BEAT - 4, SNAP);
        const hit = at("scrape", 4 + i * 0.5);
        const d = sp(f, hit, SNAP);
        const k = clamp01(d);
        const glow =
          f < hit - 14
            ? 0
            : f < hit
              ? (f - hit + 14) / 14
              : Math.exp(-(f - hit) / 16);
        const float = Math.sin(f / 22 + i * 2) * (1 - k);
        return (
          <div
            key={r.raw}
            style={{
              position: "absolute",
              left: g.x,
              top: g.y + i * (g.h + g.gap),
              width: g.w,
              height: g.h,
              borderRadius: 30,
              background: `rgba(255,255,255,${lerp(0.5, 0.94, k)})`,
              boxShadow: `0 0 0 ${4 * glow}px ${ACCENT}, ${SHADOW}`,
              opacity: clamp01(p * 1.4),
              transform: `translate(${(1 - d) * r.x + (1 - p) * 160}px, ${float * 5}px) rotate(${(1 - d) * (r.r + float * 0.5)}deg)`,
            }}
          >
            <div
              style={{
                position: "absolute",
                left: 14,
                top: 14,
                width: c,
                height: c,
                borderRadius: 20,
                background: "rgba(28,24,22,.1)",
              }}
            >
              <Dark
                n="music.note"
                x={c / 2}
                y={c / 2}
                s={c * 0.42}
                o={0.35 * (1 - k)}
              />
            </div>
            <div
              style={{
                position: "absolute",
                left: 14,
                top: 14,
                width: c,
                height: c,
                borderRadius: 20,
                overflow: "hidden",
                opacity: clamp01(k * 2),
                transform: `scale(${0.6 + 0.4 * d})`,
              }}
            >
              <AlbumArt index={r.art} size={c} />
            </div>
            <div
              style={{
                position: "absolute",
                left: c + 44,
                top: 0,
                lineHeight: `${g.h}px`,
                fontFamily: MONO,
                fontSize: P ? 40 : 36,
                whiteSpace: "nowrap",
                color: "rgba(28,24,22,.55)",
                opacity: 1 - clamp01(k * 2.5),
                transform: `translateY(${-k * 30}px)`,
              }}
            >
              {r.raw}
            </div>
            <div
              style={{
                position: "absolute",
                left: c + 44,
                top: g.h / 2 - (P ? 52 : 46),
                whiteSpace: "nowrap",
                opacity: clamp01(k * 2 - 0.5),
                transform: `translateY(${(1 - d) * 34}px)`,
              }}
            >
              <div
                style={{
                  fontSize: P ? 44 : 38,
                  fontWeight: 700,
                  color: INK,
                  lineHeight: 1.25,
                }}
              >
                {r.name}
              </div>
              <div
                style={{ fontSize: P ? 32 : 28, color: SUB, lineHeight: 1.4 }}
              >
                {r.meta}
              </div>
            </div>
            <div
              style={{
                position: "absolute",
                right: 30,
                top: g.h / 2 - 24,
                width: 48,
                height: 48,
                borderRadius: 24,
                background: ACCENT,
                transform: `scale(${d})`,
              }}
            >
              <Sym n="checkmark" x={24} y={24} s={24} />
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ───────── 端侧人声分离：一条波形拆成两条，再把人声拧到 0 ─────────
/** 人声音量：配乐里的主旋律同步淡出 */
const level = (f: number) =>
  1 - ramp(f, at("vocal", 4.5), at("vocal", 5.6), Easing.inOut(Easing.quad));
const BARS = 46;
export const Vocal = () => {
  const f = useCurrentFrame();
  const { W, H, P } = useStage();
  const s = at("vocal");
  if (f < s - 10 || f > at("artist") + 2) return null;
  const inP = sp(f, s - 6, SOFT);
  const cut = sp(f, at("vocal", 2.5), { stiffness: 130, damping: 15 });
  const out = leave(f, "artist");
  const v = level(f);
  const g = P
    ? { x0: 270, x1: 1000, ix: 158, y: 1230, d: 220, amp: 150, r: 78 }
    : { x0: 1190, x1: 1830, ix: 1080, y: 520, d: 200, amp: 140, r: 74 };
  const x0 = lerp(g.x0 - (P ? 190 : 170), g.x0, cut);
  const step = (g.x1 - x0) / (BARS - 1);
  // 人声成句、有停顿；伴奏跟着拍子起伏
  const voice = (i: number) => {
    const u = i * 0.33 + f * 0.05;
    return (
      0.1 +
      0.9 *
        Math.max(0, Math.sin(u * 0.62)) ** 0.7 *
        (0.55 + 0.45 * Math.abs(Math.sin(u * 2.9)))
    );
  };
  const band = (i: number) => {
    const u = i * 0.41 + f * 0.05;
    return (
      0.3 +
      0.4 * Math.abs(Math.sin(u * 1.57)) +
      0.2 * Math.abs(Math.sin(u * 4.1))
    );
  };
  const lane = (
    y: number,
    amp: (i: number) => number,
    k: number,
    color: string,
    o: number,
  ) =>
    Array.from({ length: BARS }, (_, i) => {
      const edge = Math.min(1, (i + 1) / 5, (BARS - i) / 5);
      const h = Math.max(
        8,
        amp(i) * k * edge * g.amp * 1.7 * clamp01(inP * 1.6 - (i / BARS) * 0.6),
      );
      return (
        <rect
          key={`${color}${i}`}
          x={x0 + i * step - step * 0.3}
          y={y - h / 2}
          width={step * 0.6}
          height={h}
          rx={step * 0.3}
          fill={color}
          opacity={o}
        />
      );
    });
  const yv = g.y - g.d * cut;
  const yb = g.y + g.d * cut;
  const R = g.r;
  const arc = 2 * Math.PI * (R - 9);
  const icon = (y: number, n: string, label: string, ring?: number) => (
    <div
      style={{
        position: "absolute",
        left: g.ix - R,
        top: y - R,
        width: R * 2,
        height: R * 2,
        opacity: clamp01(cut),
        transform: `scale(${0.6 + 0.4 * cut})`,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: R,
          background: "#2b1d17",
          boxShadow: SHADOW,
        }}
      />
      {ring !== undefined && (
        <svg
          width={R * 2}
          height={R * 2}
          style={{ position: "absolute", transform: "rotate(135deg)" }}
        >
          {[1, ring].map((l, i) => (
            <circle
              key={i}
              cx={R}
              cy={R}
              r={R - 9}
              fill="none"
              stroke={i ? "#f5e0cc" : "rgba(255,255,255,.23)"}
              strokeWidth={7}
              strokeLinecap="round"
              strokeDasharray={`${arc * 0.75 * l} ${arc}`}
              opacity={l > 0.005 ? 1 : 0}
            />
          ))}
        </svg>
      )}
      <Sym n={n} x={R} y={R} s={R * 0.78} />
      <div
        style={{
          position: "absolute",
          left: -60,
          right: -60,
          top: R * 2 + 14,
          textAlign: "center",
          fontSize: P ? 34 : 30,
          fontWeight: 600,
          color: INK,
          fontVariantNumeric: "tabular-nums",
          whiteSpace: "nowrap",
        }}
      >
        {label}
      </div>
    </div>
  );
  return (
    <AbsoluteFill
      style={{
        opacity: 1 - out,
        transform: `translateY(${-out * 90}px)`,
        filter: out > 0.01 ? `blur(${out * 14}px)` : undefined,
      }}
    >
      <svg width={W} height={H} style={{ position: "absolute" }}>
        {lane(yb, band, 1, "#3a2820", 0.88)}
        {lane(yv, voice, v, ACCENT, lerp(0.35, 1, v))}
      </svg>
      {icon(yv, "music.mic", `人声 ${Math.round(v * 100)}%`, v)}
      {icon(yb, "music.note", "伴奏")}
    </AbsoluteFill>
  );
};
