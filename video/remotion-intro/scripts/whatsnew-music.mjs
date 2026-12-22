// 新版本宣传片（1.0.33）原创配乐：程序合成，100 BPM，24 小节 + 尾音。
// 旋律直接读 src/whatsnew/score.json：文案里每个字点亮的那一刻，就是一个音。
// 「歌词慢了半拍」一段，旋律真的晚 0.4 秒；四下「减号」之后回到拍子上。
// 用法：node scripts/whatsnew-music.mjs public/whatsnew/score.wav
import { readFileSync, writeFileSync } from "node:fs";

const S = JSON.parse(
  readFileSync(new URL("../src/whatsnew/score.json", import.meta.url)),
);
const SR = 48000;
const beat = 60 / S.bpm;
const total = S.bars * 4 * beat + S.tail;
const N = Math.ceil(total * SR);
const bus = () => [new Float32Array(N), new Float32Array(N)];
const dry = bus(); // 鼓、贝斯
const wet = bus(); // 送混响
const TAU = Math.PI * 2;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
let seed = 7;
const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const add = (b, i, v, pan = 0) => {
  if (i < 0 || i >= N) return;
  b[0][i] += v * Math.cos(((pan + 1) * Math.PI) / 4) * 1.2;
  b[1][i] += v * Math.sin(((pan + 1) * Math.PI) / 4) * 1.2;
};
const play = (b, at, dur, fn, pan = 0) => {
  const s0 = Math.round(at * SR);
  const n = Math.round(dur * SR);
  for (let k = 0; k < n; k++) add(b, s0 + k, fn(k / SR, k / n), pan);
};
const ch = S.chapters;
const last = S.bars - 1;
const out = ch.outro;
const abs = (c, rel) => (ch[c] * 4 + rel) * beat;

// —— 电钢琴：FM，敲击处有铃音 ——
const rhodes = (at, m, dur, g, pan = 0) => {
  const f = hz(m);
  play(
    wet,
    at,
    dur + 0.5,
    (t) => {
      const env =
        Math.min(1, t / 0.004) *
        Math.exp(-t * 1.5) *
        (t > dur ? Math.exp(-(t - dur) * 14) : 1);
      const mod =
        Math.sin(TAU * f * t) * 1.5 * Math.exp(-t * 4) +
        Math.sin(TAU * f * 14 * t) * 0.22 * Math.exp(-t * 26);
      return (
        Math.sin(TAU * f * t + mod) *
        env *
        g *
        (1 + 0.12 * Math.sin(TAU * 4.6 * t))
      );
    },
    pan,
  );
};
const chords = [
  [53, 57, 60, 64, 67],
  [55, 59, 62, 64, 69],
  [52, 59, 62, 67, 71],
  [57, 60, 64, 67, 71],
];
const roots = [41, 43, 40, 45];
const at = (bar, b = 0) => (bar * 4 + b) * beat;
for (let bar = 0; bar < S.bars; bar++) {
  const c = bar === last ? [48, 55, 60, 64, 71, 74] : chords[bar % 4];
  const hits =
    bar < 2 || bar >= out
      ? [[0, 3.9, 1]]
      : bar % 2
        ? [
            [0, 1.2, 1],
            [1.5, 0.7, 0.6],
            [2.5, 1.3, 0.8],
          ]
        : [
            [0, 1.4, 1],
            [2.5, 1.2, 0.75],
          ];
  for (const [b, d, g] of hits)
    c.forEach((m, i) =>
      rhodes(at(bar, b) + i * 0.012, m, d * beat, 0.058 * g, (i - 2) * 0.18),
    );
}

// —— 低频长音垫：开场和收尾 ——
for (const [bar, len, m] of [
  [0, 2, 41],
  [out, 1, roots[out % 4]],
  [last, 1.6, 36],
])
  play(
    wet,
    at(bar),
    len * 4 * beat,
    (t, p) =>
      (Math.sin(TAU * hz(m) * t) +
        0.4 * Math.sin(TAU * hz(m + 12) * 1.003 * t)) *
      0.09 *
      Math.min(1, t / 0.6) *
      (1 - p) ** 0.7,
  );

// —— 旋律：木琴 + 八度铃，每个字一个音 ——
const mallet = (t0, m, g, pan) => {
  const f = hz(m);
  play(
    wet,
    t0,
    1.1,
    (t) => {
      const e = Math.min(1, t / 0.002);
      return (
        e *
        g *
        (Math.sin(TAU * f * t) * Math.exp(-t * 5.5) +
          0.32 * Math.sin(TAU * f * 3.93 * t) * Math.exp(-t * 22) +
          0.2 * Math.sin(TAU * f * 2 * t) * Math.exp(-t * 7))
      );
    },
    pan,
  );
};
for (const l of S.lines)
  l.beats.forEach((b, i) => {
    if (b === null || !l.notes[i]) return; // 0 = 人声关掉后没有旋律
    const g = l.gains?.[i] ?? 1;
    const t0 = abs(l.ch, b) + (l.lag ? S.lag : 0);
    mallet(t0, l.notes[i], 0.2 * g, (i / l.beats.length - 0.5) * 0.5);
    if (!l.lag) mallet(t0, l.notes[i] - 12, 0.07 * g, 0);
  });
// 开场字标与片尾字标：上行琶音
[60, 64, 67, 71, 72, 76, 79, 84].forEach((m, i) =>
  mallet(at(0, 2) + i * 0.075, m, 0.12, i / 8 - 0.5),
);
mallet(at(1), 79, 0.16, 0);
[60, 64, 67, 72, 76, 79, 83, 88].forEach((m, i) =>
  mallet(at(last) + i * 0.06, m, 0.12, i / 8 - 0.5),
);

// —— 鼓 ——
const kick = (t0, g) => {
  let ph = 0;
  play(dry, t0, 0.34, (t) => {
    ph += (46 + 95 * Math.exp(-t * 34)) / SR;
    return Math.tanh(Math.sin(TAU * ph) * 1.4) * Math.exp(-t * 10) * 0.42 * g;
  });
};
const clap = (t0, g) => {
  let lp = 0,
    hp = 0;
  play(
    wet,
    t0,
    0.2,
    (t) => {
      const n = noise();
      lp += 0.45 * (n - lp);
      hp += 0.12 * (lp - hp);
      const burst = t < 0.024 ? 0.4 + 0.6 * (1 - (t % 0.008) / 0.008) : 1;
      return (lp - hp) * Math.exp(-t * 24) * burst * 0.24 * g;
    },
    0.08,
  );
};
const shaker = (t0, g, pan) => {
  let p = 0;
  play(
    dry,
    t0,
    0.07,
    (t) => {
      const n = noise();
      const h = n - p;
      p = n;
      return h * Math.min(1, t / 0.008) * Math.exp(-t * 60) * 0.045 * g;
    },
    pan,
  );
};
for (let bar = 2; bar < out; bar++) {
  for (const b of bar % 2 ? [0, 1.75, 2.5] : [0, 2.5])
    kick(at(bar, b), b % 1 ? 0.75 : 1);
  const bare = bar === ch.offset; // 慢半拍那一小节只留底鼓和沙锤，错位听得更清楚
  if (!bare) {
    clap(at(bar, 1), 1);
    clap(at(bar, 3), 1);
  }
  for (let s = 0; s < 16; s++)
    shaker(
      at(bar, s / 4),
      s % 4 === 2 ? 1.2 : s % 2 ? 0.45 : 0.8,
      s % 2 ? 0.35 : -0.35,
    );
}
[2, 2.5, 3, 3.25, 3.5, 3.75].forEach((b, i) =>
  clap(at(out - 1, b), 0.4 + i * 0.12),
);

// —— 贝斯 ——
for (let bar = 2; bar < out; bar++) {
  const r = roots[bar % 4];
  for (const [b, d, o] of bar >= ch.words
    ? [
        [0, 0.8, 0],
        [1, 0.4, 12],
        [1.75, 0.5, 0],
        [2.5, 0.8, 0],
        [3.5, 0.4, 7],
      ]
    : [
        [0, 1.3, 0],
        [1.75, 0.5, 0],
        [2.5, 1.1, 0],
      ])
    play(
      dry,
      at(bar, b),
      d * beat,
      (t, p) =>
        Math.tanh(
          1.7 * Math.sin(TAU * hz(r + o) * t) +
            0.35 * Math.sin(TAU * hz(r + o) * 2 * t),
        ) *
        0.2 *
        Math.min(1, t / 0.006) *
        (1 - p) ** 0.5,
    );
}

// —— 音效 ——
const whoosh = (endAt, len, g) => {
  let lp = 0;
  play(wet, endAt - len, len + 0.25, (t) => {
    const p = Math.min(1, t / len);
    lp += (0.02 + 0.35 * p * p) * (noise() - lp);
    return lp * g * (t < len ? p * p : Math.exp(-(t - len) * 16));
  });
};
const boom = (t0, g) => {
  let ph = 0;
  play(wet, t0, 1.6, (t) => {
    ph += (38 + 40 * Math.exp(-t * 9)) / SR;
    return Math.sin(TAU * ph) * Math.exp(-t * 2.8) * 0.36 * g;
  });
};
const tick = (t0) =>
  play(
    dry,
    t0,
    0.05,
    (t) =>
      (Math.sin(TAU * 1900 * t) + noise() * 0.4) * Math.exp(-t * 130) * 0.3,
  );
for (const b of Object.values(ch).slice(1)) whoosh(at(b), 0.7, 0.32);
whoosh(at(last), 1.4, 0.3);
for (const [t0, g] of [
  [at(1), 0.6],
  [at(2), 0.9],
  [abs("dav", 4), 0.8],
  [abs("server", 7), 0.7],
  [abs("scrape", 4), 1],
  [abs("name", 4), 1],
  [abs("album", 4), 1],
  [abs("vocal", 2.5), 1],
  [abs("screen", 2), 0.7],
  [abs("screen", 5), 0.6],
  [abs("screen", 8), 0.9],
  [at(last), 1.1],
])
  boom(t0, g);
S.taps.forEach((b) => tick(abs("offset", b)));
// 识别声呐
for (const b of [0.5, 1.5, 2.5])
  play(
    wet,
    abs("name", b),
    1.4,
    (t) =>
      Math.sin(TAU * hz(91) * t) *
      Math.exp(-t * 4) *
      0.05 *
      Math.min(1, t / 0.004),
  );
// 歌曲落进手机、服务器卡片弹出
[0, 1, 2, 3, 4, 5].forEach((i) => {
  tick(abs("dav", 4 + i * 0.5));
  tick(abs("server", 0.5 + i * 0.5));
});
// 候选封面落位
[0, 1, 2, 3, 4].forEach((i) => tick(abs("album", 0.25 + i * 0.25)));

// —— 混响：四组梳状 + 两级全通 ——
const reverb = (x, off) => {
  const out = new Float32Array(N);
  for (const [d, g] of [
    [1557, 0.8],
    [1617, 0.79],
    [1491, 0.81],
    [1422, 0.82],
  ]) {
    const D = d * 2 + off,
      y = new Float32Array(N);
    let lp = 0;
    for (let i = 0; i < N; i++) {
      const f = i >= D ? y[i - D] : 0;
      lp = f * 0.65 + lp * 0.35;
      y[i] = x[i] + lp * g;
      out[i] += y[i] * 0.25;
    }
  }
  for (const d of [225, 556]) {
    const D = d * 2 + off,
      y = new Float32Array(N);
    for (let i = 0; i < N; i++)
      y[i] = -0.5 * out[i] + (i >= D ? out[i - D] + 0.5 * y[i - D] : 0);
    out.set(y);
  }
  return out;
};
const rv = [reverb(wet[0], 0), reverb(wet[1], 37)];
const mix = [0, 1].map((c) =>
  Float32Array.from(dry[c], (v, i) => v + wet[c][i] + rv[c][i] * 0.2),
);
let peak = 0;
for (const c of mix) for (const v of c) peak = Math.max(peak, Math.abs(v));
const buf = Buffer.alloc(44 + N * 4);
buf.write("RIFF", 0);
buf.writeUInt32LE(36 + N * 4, 4);
buf.write("WAVEfmt ", 8);
buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20);
buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 4, 28);
buf.writeUInt16LE(4, 32);
buf.writeUInt16LE(16, 34);
buf.write("data", 36);
buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  const fade = Math.min(1, (total - i / SR) / 1.0);
  for (let c = 0; c < 2; c++)
    buf.writeInt16LE(
      Math.round(
        Math.tanh((mix[c][i] / peak) * 1.7) * 0.9 * Math.max(0, fade) * 32767,
      ),
      44 + i * 4 + c * 2,
    );
}
writeFileSync(process.argv[2], buf);
console.log(process.argv[2], total.toFixed(2) + "s");
