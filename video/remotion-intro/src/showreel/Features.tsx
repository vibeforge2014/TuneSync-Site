import { AbsoluteFill, Img, useCurrentFrame } from "remotion";
import { useSpectrum } from "./Backdrop";
import { media, useCopy, useLang, useStage } from "./copy";
import { abs, CORAL, FONT, MaskLine, on } from "./Overlays";
import { deviceSize, poseAt, PORTRAIT_SCALE } from "./pose";
import { BEAT, ease, easeIn, kick, rand, S, SNAP } from "./timeline";

// ───────────────────────── 09 录音棚：EQ 曲线从平直弹到暖声预设 ─────────────────────────

// 四个频段（对数横轴 0-1）与「暖声」预设增益（dB），和录屏里点下的预设同拍
const BANDS = [
  { x: 0.14, q: 0.13, warm: 4.5 },
  { x: 0.36, q: 0.12, warm: 2 },
  { x: 0.64, q: 0.1, warm: -2.5 },
  { x: 0.86, q: 0.12, warm: -1.5 },
];
const WARM_AT = S.studio + 120 + 18;

const gainAt = (x: number, gains: number[]) =>
  BANDS.reduce(
    (sum, b, i) => sum + gains[i] * Math.exp(-((x - b.x) ** 2) / (2 * b.q * b.q)),
    0,
  );

const EqScope = ({
  left,
  top,
  width,
  height,
}: {
  left: number;
  top: number;
  width: number;
  height: number;
}) => {
  const f = useCurrentFrame();
  const spectrum = useSpectrum(48);
  // 节点每拍弹出一个；暖声预设用弹簧把增益推过去（会有一点点过冲）
  const warm = f >= WARM_AT ? on(f, WARM_AT, { stiffness: 150, damping: 12 }) : 0;
  const gains = BANDS.map(
    (b, i) =>
      b.warm * warm +
      // 预设前：节点刚出现时随底鼓轻轻跳一下，表示可以拖
      (1 - warm) * 0.8 * Math.sin(f * 0.09 + i * 1.7) * on(f, S.studio + i * BEAT, SNAP),
  );
  const dbToY = (db: number) => height / 2 - (db / 8) * (height / 2) * 0.9;
  const N = 120;
  const curve: string[] = [];
  for (let i = 0; i <= N; i++) {
    const x = i / N;
    curve.push(`${(x * width).toFixed(1)},${dbToY(gainAt(x, gains)).toFixed(1)}`);
  }
  const area = `0,${height} ${curve.join(" ")} ${width},${height}`;
  const appear = on(f, S.studio - 4, SNAP);
  const grid = [0.1, 0.25, 0.4, 0.55, 0.7, 0.85];
  return (
    <svg
      width={width}
      height={height}
      style={abs({
        left,
        top,
        overflow: "visible",
        opacity: Math.min(1, appear * 1.3),
        transform: `translateY(${(1 - appear) * 40}px)`,
      })}
    >
      <defs>
        <linearGradient id="eq-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={CORAL} stopOpacity="0.38" />
          <stop offset="1" stopColor={CORAL} stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* 实时频谱（来自配乐） */}
      {spectrum.map((v, i) => {
        const w = width / spectrum.length;
        const h = v * height * 0.62;
        return (
          <rect
            key={i}
            x={i * w + 2}
            y={height - h}
            width={w - 4}
            height={h}
            rx={2}
            fill="rgba(255,255,255,.08)"
          />
        );
      })}
      {grid.map((g) => (
        <line
          key={g}
          x1={g * width}
          x2={g * width}
          y1={0}
          y2={height}
          stroke="rgba(255,255,255,.07)"
          strokeWidth={1.5}
        />
      ))}
      <line
        x1={0}
        x2={width}
        y1={height / 2}
        y2={height / 2}
        stroke="rgba(255,255,255,.16)"
        strokeWidth={1.5}
        strokeDasharray="6 8"
      />
      <polygon points={area} fill="url(#eq-fill)" />
      <polyline
        points={curve.join(" ")}
        fill="none"
        stroke={CORAL}
        strokeWidth={5}
        strokeLinejoin="round"
        style={{ filter: "drop-shadow(0 0 12px rgba(255,106,69,.85))" }}
      />
      {BANDS.map((b, i) => {
        const p = on(f, S.studio + i * BEAT, SNAP);
        if (p <= 0) return null;
        const cx = b.x * width;
        const cy = dbToY(gainAt(b.x, gains));
        const hit = f >= WARM_AT ? Math.exp(-(f - WARM_AT) / 10) : 0;
        return (
          <g key={i} transform={`translate(${cx} ${cy}) scale(${p})`}>
            <circle r={26 + 18 * hit} fill="rgba(255,106,69,.18)" />
            <circle r={13} fill="#fff" stroke={CORAL} strokeWidth={5} />
          </g>
        );
      })}
    </svg>
  );
};

const ModuleChips = ({
  left,
  top,
  centered,
}: {
  left: number;
  top: number;
  centered: boolean;
}) => {
  const f = useCurrentFrame();
  const { studio } = useCopy();
  return (
    <div
      style={abs({
        left: centered ? 0 : left,
        right: centered ? 0 : undefined,
        top,
        display: "flex",
        justifyContent: centered ? "center" : "flex-start",
        gap: 16,
      })}
    >
      {studio.modules.map((name, i) => {
        // 每两拍点亮一个模块，与录屏里依次打开压缩、EQ 的节奏一致
        const start = S.studio + 12 + i * 2 * BEAT;
        const p = on(f, start, SNAP);
        const lit = f >= start ? 1 : 0;
        return (
          <div
            key={name}
            style={{
              height: 60,
              padding: "0 26px",
              borderRadius: 30,
              display: "flex",
              alignItems: "center",
              fontSize: 30,
              fontWeight: 700,
              color: lit ? "#fff" : "rgba(255,255,255,.4)",
              background: lit
                ? `rgba(255,106,69,${0.22 + 0.25 * kick(f) * lit})`
                : "rgba(255,255,255,.06)",
              boxShadow: lit
                ? `inset 0 0 0 2px ${CORAL}, 0 0 ${24 * p}px rgba(255,106,69,.5)`
                : "inset 0 0 0 2px rgba(255,255,255,.12)",
              transform: `scale(${1 + 0.12 * (1 - p) * lit})`,
            }}
          >
            {name}
          </div>
        );
      })}
    </div>
  );
};

export const Studio = () => {
  const f = useCurrentFrame();
  const { studio } = useCopy();
  const { W, P } = useStage();
  if (f < S.studio - 8 || f > S.recognize + 4) return null;
  const exit = easeIn(f, S.recognize - 18, S.recognize);
  const size = P ? Math.round(studio.size * (studio.size > 100 ? 0.92 : 0.76)) : studio.size;
  const left = P ? 90 : 150;
  const scope = P
    ? { left: 90, top: 320, width: W - 180, height: 260 }
    : { left: 150, top: 470, width: 780, height: 300 };
  return (
    <AbsoluteFill
      style={{
        fontFamily: FONT,
        opacity: 1 - exit,
        filter: exit > 0 ? `blur(${exit * 10}px)` : undefined,
      }}
    >
      <MaskLine
        text={studio.title}
        start={S.studio + 2}
        end={S.recognize - 20}
        size={size}
        style={{ left, top: P ? 150 : 300 }}
      />
      <EqScope {...scope} />
      <ModuleChips
        left={left}
        top={P ? scope.top + scope.height + 40 : scope.top + scope.height + 44}
        centered={P}
      />
    </AbsoluteFill>
  );
};

// ───────────────────────── 10 听歌识曲：标签卡从手机里浮出，字段逐拍补全 ─────────────────────────

const PING = [S.recognize, S.recognize + 2 * BEAT];
const FILL_AT = S.recognize + 3 * BEAT; // 第二声「声呐」之后开始补全
const COVER_AT = FILL_AT + 4 * 15;

// 原始文件的波形（确定性伪随机）
const WAVE = Array.from({ length: 56 }, (_, i) =>
  0.25 + 0.75 * Math.abs(Math.sin(i * 0.55) * 0.6 + (rand(i) - 0.5) * 0.8),
);

export const Recognize = () => {
  const f = useCurrentFrame();
  const { recognize } = useCopy();
  const lang = useLang();
  const { W, H, P } = useStage();
  if (f < S.recognize - 10 || f > S.montage + 2) return null;

  const cardW = P ? 820 : 720;
  const cardH = 420;
  const cardLeft = P ? (W - cardW) / 2 : 150;
  const cardTop = P ? 560 : 500;
  // 卡片从手机屏幕中心浮出（对象连续：标签本来就属于手机里的这首歌）
  const pose = poseAt(f, P);
  const phoneX = pose.x * W;
  const phoneY = pose.y * H;
  const emerge = on(f, S.recognize - 6, { stiffness: 120, damping: 16 });
  const cx = cardLeft + cardW / 2;
  const cy = cardTop + cardH / 2;
  const dx = (phoneX - cx) * (1 - emerge);
  const dy = (phoneY - cy) * (1 - emerge);
  const { sw } = deviceSize(1);
  const startScale = (sw * pose.s * (P ? PORTRAIT_SCALE : 1)) / cardW;
  const scale = startScale + (1 - startScale) * emerge;
  const exit = easeIn(f, S.montage - 14, S.montage + 2);

  const titleSize = P ? Math.round(recognize.size * 0.78) : recognize.size;
  const gap = titleSize * 1.19;
  const titleTop = P ? 150 : 230;

  const art = 168;
  const cover = on(f, COVER_AT, SNAP);
  // 10 秒片段扫描窗口：第一拍到第二声「声呐」
  const scan = ease(f, S.recognize + 6, PING[1]);
  const scanned = f >= PING[1] ? 1 : 0;

  const [titleField, ...rest] = recognize.fields;
  const fieldP = (i: number) => on(f, FILL_AT + i * 15, SNAP);

  return (
    <AbsoluteFill style={{ fontFamily: FONT }}>
      <div style={{ opacity: 1 - exit }}>
        <MaskLine
          text={recognize.lines[0]}
          start={S.recognize + 4}
          end={S.montage - 22}
          size={titleSize}
          style={{ left: P ? 90 : 150, top: titleTop }}
        />
        <MaskLine
          text={recognize.lines[1]}
          accent={recognize.accent}
          start={S.recognize + 2 * BEAT + 4}
          end={S.montage - 18}
          size={titleSize}
          style={{ left: P ? 90 : 150, top: titleTop + gap }}
        />
      </div>
      <div
        style={abs({
          left: cardLeft,
          top: cardTop,
          width: cardW,
          height: cardH,
          borderRadius: 40,
          background: "rgba(22,20,19,.86)",
          boxShadow:
            "inset 0 0 0 1.5px rgba(255,255,255,.12), 0 40px 90px rgba(0,0,0,.55)",
          opacity: Math.min(1, emerge * 1.6) * (1 - exit),
          transform: `translate(${dx}px, ${dy}px) scale(${scale * (1 + 0.15 * exit)})`,
          filter: exit > 0 ? `blur(${exit * 14}px)` : undefined,
          padding: 36,
          boxSizing: "border-box",
        })}
      >
        {/* 封面位：先是虚线空位 + 声呐波纹，补全后翻出封面 */}
        <div
          style={abs({
            left: 36,
            top: 36,
            width: art,
            height: art,
            perspective: 600,
          })}
        >
          {PING.map((s) =>
            f >= s && f < s + 60 ? (
              <div key={s} style={abs({ left: art / 2, top: art / 2 })}>
                {[0, 10].map((d) => {
                  const t = Math.max(0, (f - s - d) / 50);
                  const r = 60 + t * 260;
                  return (
                    <div
                      key={d}
                      style={abs({
                        left: -r,
                        top: -r,
                        width: r * 2,
                        height: r * 2,
                        borderRadius: "50%",
                        border: `3px solid rgba(255,170,90,${(1 - t) * 0.7})`,
                      })}
                    />
                  );
                })}
              </div>
            ) : null,
          )}
          <div
            style={abs({
              inset: 0,
              borderRadius: 22,
              border: "3px dashed rgba(255,255,255,.22)",
              opacity: 1 - cover,
            })}
          />
          <Img
            src={media(lang, "cover.png")}
            style={abs({
              inset: 0,
              width: art,
              height: art,
              borderRadius: 22,
              objectFit: "cover",
              opacity: Math.min(1, cover * 2),
              transform: `rotateY(${(1 - cover) * 90}deg)`,
              boxShadow: `0 20px 40px rgba(0,0,0,.5)`,
            })}
          />
        </div>
        {/* 标题：文件名 → 识别出的歌名 */}
        <div
          style={abs({
            left: 36 + art + 32,
            right: 36,
            top: 44,
            height: 70,
          })}
        >
          <div
            style={abs({
              left: 0,
              top: 14,
              fontSize: 36,
              fontWeight: 600,
              color: "rgba(255,255,255,.45)",
              fontFamily: '"SF Mono", Menlo, monospace',
              opacity: 1 - fieldP(0),
              transform: `translateY(${-fieldP(0) * 30}px)`,
              whiteSpace: "nowrap",
            })}
          >
            {recognize.file}
          </div>
          <div
            style={abs({
              left: 0,
              top: 0,
              fontSize: 54,
              fontWeight: 800,
              color: "#fff",
              opacity: Math.min(1, fieldP(0) * 1.4),
              transform: `translateY(${(1 - fieldP(0)) * 30}px)`,
              whiteSpace: "nowrap",
            })}
          >
            {titleField[1]}
          </div>
        </div>
        {/* 其余字段：标签 + 值，逐个八分音符补全 */}
        <div
          style={abs({
            left: 36 + art + 32,
            right: 36,
            top: 128,
            display: "flex",
            flexDirection: "column",
            gap: 10,
          })}
        >
          {rest.map(([label, value], i) => {
            const p = fieldP(i + 1);
            return (
              <div
                key={label}
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  gap: 18,
                  fontSize: 30,
                  height: 36,
                }}
              >
                <span
                  style={{
                    width: 96,
                    flexShrink: 0,
                    color: "rgba(255,255,255,.4)",
                    fontWeight: 600,
                  }}
                >
                  {label}
                </span>
                <span
                  style={{
                    position: "relative",
                    flex: 1,
                    height: 36,
                  }}
                >
                  <span
                    style={abs({
                      left: 0,
                      top: 16,
                      width: 160,
                      height: 6,
                      borderRadius: 3,
                      background: "rgba(255,255,255,.1)",
                      opacity: 1 - p,
                    })}
                  />
                  <span
                    style={abs({
                      left: 0,
                      top: 0,
                      color: "#fff",
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                      opacity: Math.min(1, p * 1.4),
                      transform: `translateX(${(1 - p) * 24}px)`,
                    })}
                  >
                    {value}
                  </span>
                </span>
              </div>
            );
          })}
        </div>
        {/* 底部：原始音频波形与 10 秒识别窗口 */}
        <svg
          width={cardW - 72}
          height={80}
          style={abs({ left: 36, bottom: 30, overflow: "visible" })}
        >
          {WAVE.map((v, i) => {
            const w = (cardW - 72) / WAVE.length;
            const u = i / WAVE.length;
            const inWindow = u >= 0.22 && u < 0.46;
            const swept = inWindow && u < 0.22 + 0.24 * scan;
            const h = v * 70 * (1 + (swept ? 0.25 * kick(f) : 0));
            return (
              <rect
                key={i}
                x={i * w + 2}
                y={40 - h / 2}
                width={w - 4}
                height={h}
                rx={(w - 4) / 2}
                fill={
                  swept
                    ? `rgba(255,170,90,${scanned ? 1 : 0.9})`
                    : "rgba(255,255,255,.18)"
                }
              />
            );
          })}
          {scan > 0 && scan < 1 && (
            <rect
              x={(cardW - 72) * (0.22 + 0.24 * scan) - 2}
              y={-6}
              width={4}
              height={92}
              rx={2}
              fill="#fff"
              style={{ filter: "drop-shadow(0 0 8px rgba(255,170,90,.9))" }}
            />
          )}
        </svg>
      </div>
    </AbsoluteFill>
  );
};
