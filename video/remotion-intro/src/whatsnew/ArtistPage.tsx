import type { CSSProperties } from "react";
import { AlbumArt } from "../showreel/Covers";
import { Sym } from "./Player";
import { clamp01, ramp } from "./timeline";

// 歌手页（ArtistDetailView / ArtistSpotlightStage）的界面复刻，内容是演示数据。
const NAMES = [
  "晚风",
  "山间来信",
  "雨后的街道",
  "日光慢行",
  "海边的清晨",
  "往常",
  "远山",
  "微光",
];
const SONGS = ["晚风", "走过街角", "灯火微明", "归途", "远处的灯"];
const ALBUMS = Array.from({ length: 46 }, (_, i) => ({
  name:
    i < 8
      ? NAMES[i]
      : `${NAMES[(i * 3) % 8]}${["（现场版）", "（重制版）", "（器乐版）", " EP"][i % 4]}`,
  art: (i * 3) % 8,
  year: 2026 - Math.floor(i / 3),
  n: 4 + ((i * 7) % 10),
}));
const ROW = 74;
export const ARTIST_H = 1010 + ALBUMS.length * ROW + 120;

const t = (size: number, o = 1, weight = 400): CSSProperties => ({
  fontSize: size,
  color: `rgba(255,255,255,${o})`,
  fontWeight: weight,
  whiteSpace: "nowrap",
  lineHeight: 1.25,
});
const Head = ({ y, title, n }: { y: number; title: string; n: number }) => (
  <div
    style={{
      position: "absolute",
      left: 20,
      top: y,
      display: "flex",
      gap: 8,
      alignItems: "center",
    }}
  >
    <div
      style={{ width: 3.5, height: 17, borderRadius: 2, background: "#e9b872" }}
    />
    <span style={t(19, 1, 600)}>{title}</span>
    <span style={t(13, 0.6)}>{n}</span>
  </div>
);

export const ArtistPage = ({
  scroll,
  spin,
}: {
  scroll: number;
  spin: number;
}) => {
  const bar = ramp(scroll, 130, 190);
  const k = clamp01(scroll / 240);
  const visible = (y: number, h: number) =>
    y + h > scroll - 20 && y < scroll + 900;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background:
          "linear-gradient(180deg,#6d4a24 0%,#3a2817 40%,#17110c 100%)",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: -60,
          top: -40,
          width: 520,
          height: 520,
          background:
            "radial-gradient(closest-side, rgba(238,186,112,.55), transparent)",
          opacity: 1 - k,
        }}
      />
      <div style={{ position: "absolute", left: 0, right: 0, top: -scroll }}>
        {/* 圆形头像 + 棱镜光环 */}
        <div
          style={{
            position: "absolute",
            left: 201 - 90,
            top: 118,
            width: 180,
            height: 180,
            transform: `scale(${1 - k * 0.14})`,
            opacity: 1 - k * 0.35,
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: 90,
              background: `conic-gradient(from ${spin}deg, #ffe0a8, #d98b4a, rgba(255,255,255,.2), #f0a860, #ffe0a8)`,
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 4,
              borderRadius: 90,
              overflow: "hidden",
            }}
          >
            <AlbumArt index={3} size={172} />
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 322,
            textAlign: "center",
          }}
        >
          <div style={t(34, 1, 700)}>顾遥</div>
          <div style={{ ...t(14, 0.7), marginTop: 4 }}>412 首歌曲</div>
        </div>
        {[
          ["play.fill", "播放", 20, "#e0563f"],
          ["shuffle", "随机播放", 207, "rgba(255,255,255,.16)"],
        ].map(([s, l, x, bg]) => (
          <div
            key={l}
            style={{
              position: "absolute",
              left: x as number,
              top: 410,
              width: 175,
              height: 48,
              borderRadius: 24,
              background: bg as string,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 9,
            }}
          >
            <div style={{ position: "relative", width: 16, height: 16 }}>
              <Sym n={s as string} x={8} y={8} s={16} />
            </div>
            <span style={t(16, 1, 600)}>{l}</span>
          </div>
        ))}
        <div
          style={{
            position: "absolute",
            left: 20,
            right: 20,
            top: 478,
            height: 62,
            borderRadius: 18,
            background: "rgba(255,255,255,.09)",
            display: "flex",
          }}
        >
          {[
            ["46", "专辑"],
            ["9", "单曲"],
            ["412", "歌曲"],
          ].map(([n, l]) => (
            <div
              key={l}
              style={{ flex: 1, textAlign: "center", paddingTop: 11 }}
            >
              <div style={t(17, 1, 600)}>{n}</div>
              <div style={t(11.5, 0.6)}>{l}</div>
            </div>
          ))}
        </div>
        <Head y={570} title="歌曲" n={412} />
        <div
          style={{
            position: "absolute",
            left: 16,
            right: 16,
            top: 606,
            height: 5 * 62 + 12,
            borderRadius: 22,
            background: "rgba(255,255,255,.08)",
          }}
        >
          {SONGS.map((s, i) => (
            <div
              key={s}
              style={{
                position: "absolute",
                left: 14,
                right: 16,
                top: 6 + i * 62,
                height: 62,
                display: "flex",
                alignItems: "center",
                gap: 12,
              }}
            >
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 8,
                  overflow: "hidden",
                }}
              >
                <AlbumArt index={i < 3 ? 0 : 1} size={44} />
              </div>
              <div>
                <div style={t(16, 1, 500)}>{s}</div>
                <div style={t(12.5, 0.6)}>{i < 3 ? "晚风" : "山间来信"}</div>
              </div>
            </div>
          ))}
        </div>
        <Head y={960} title="专辑" n={ALBUMS.length} />
        <div
          style={{
            position: "absolute",
            left: 16,
            right: 16,
            top: 998,
            height: ALBUMS.length * ROW + 12,
            borderRadius: 22,
            background: "rgba(255,255,255,.1)",
          }}
        >
          {ALBUMS.map((a, i) =>
            visible(998 + 6 + i * ROW, ROW) ? (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: 12,
                  right: 14,
                  top: 6 + i * ROW,
                  height: ROW,
                  display: "flex",
                  alignItems: "center",
                  gap: 13,
                  borderBottom:
                    i < ALBUMS.length - 1
                      ? "0.5px solid rgba(255,255,255,.1)"
                      : undefined,
                }}
              >
                <div
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 9,
                    overflow: "hidden",
                  }}
                >
                  <AlbumArt index={a.art} size={56} />
                </div>
                <div>
                  <div style={t(16.5, 1, 500)}>{a.name}</div>
                  <div style={t(13, 0.6)}>
                    {a.year} · {a.n} 首歌曲
                  </div>
                </div>
              </div>
            ) : null,
          )}
        </div>
      </div>
      {/* 顶栏：滚过 150 点后标题收进来 */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: 112,
          background:
            "linear-gradient(180deg, rgba(92,62,30,.97) 70%, rgba(92,62,30,.86))",
          opacity: bar,
        }}
      />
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
        style={{ position: "absolute", left: 56, top: 22, ...t(17, 1, 600) }}
      >
        9:41
      </div>
      <Sym n="cellularbars" x={304} y={33} s={19} />
      <Sym n="wifi" x={327} y={33} s={18} />
      <Sym n="battery.100percent" x={353} y={33} s={27} />
      {[
        ["chevron.left", 40],
        ["ellipsis", 362],
      ].map(([n, x]) => (
        <div key={n}>
          <div
            style={{
              position: "absolute",
              left: (x as number) - 21,
              top: 62,
              width: 42,
              height: 42,
              borderRadius: 21,
              background: "rgba(255,255,255,.16)",
            }}
          />
          <Sym n={n as string} x={x as number} y={83} s={18} />
        </div>
      ))}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 72 + (1 - bar) * 14,
          textAlign: "center",
          opacity: bar,
          ...t(18, bar, 600),
        }}
      >
        顾遥
      </div>
      {/* 悬浮标签栏 */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 150,
          background:
            "linear-gradient(180deg, transparent, rgba(16,12,9,.9) 70%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 21,
          top: 789,
          width: 288,
          height: 62,
          borderRadius: 31,
          background: "rgba(44,38,33,.94)",
          boxShadow: "inset 0 0 0 .5px rgba(255,255,255,.16)",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 96,
            top: 4,
            width: 96,
            height: 54,
            borderRadius: 27,
            background: "rgba(255,255,255,.12)",
          }}
        />
        {[
          ["house.fill", "首页"],
          ["square.stack.3d.up.fill", "资料库"],
          ["gearshape.fill", "设置"],
        ].map(([n, l], i) => (
          <div key={n}>
            <Sym n={n} x={48 + i * 96} y={24} s={22} />
            <div
              style={{
                position: "absolute",
                left: i * 96,
                width: 96,
                top: 39,
                textAlign: "center",
                ...t(10, 1, 600),
              }}
            >
              {l}
            </div>
          </div>
        ))}
      </div>
      <div
        style={{
          position: "absolute",
          left: 319,
          top: 789,
          width: 62,
          height: 62,
          borderRadius: 31,
          background: "rgba(44,38,33,.94)",
          boxShadow: "inset 0 0 0 .5px rgba(255,255,255,.16)",
        }}
      >
        <Sym n="magnifyingglass" x={31} y={31} s={22} />
      </div>
    </div>
  );
};
