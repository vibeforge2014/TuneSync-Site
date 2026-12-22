/**
 * Side A: an original eight-bar loop, synthesised in the browser the first time
 * someone reaches for the needle. No audio file ships with the site.
 *
 * 100 BPM is deliberate. A record at 33⅓ turns once every 1.8 s — exactly three
 * beats — so the kicks land on the same three spokes of the groove map.
 */
const RATE = 44100;
const BEAT = 60 / 100;
const BAR = BEAT * 4;
const BARS = 8;
/** Bars rendered ahead of the loop so its reverb tails wrap seamlessly. */
const LEAD = 2;

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

const CHORDS: { bass: number; notes: number[] }[] = [
  { bass: 38, notes: [53, 57, 60, 64] }, // Dm9
  { bass: 43, notes: [53, 57, 59, 64] }, // G13
  { bass: 36, notes: [52, 55, 59, 62] }, // Cmaj9
  { bass: 45, notes: [52, 55, 59, 60] }, // Am9
  { bass: 41, notes: [52, 55, 57, 60] }, // Fmaj9
  { bass: 40, notes: [50, 55, 59, 64] }, // Em7
  { bass: 38, notes: [53, 57, 60, 64] }, // Dm9
  { bass: 43, notes: [53, 57, 60, 62] }, // G7sus
];

/** [beat, midi] per bar. */
const MELODY: [number, number][][] = [
  [[1.5, 76], [2, 74], [3, 72]],
  [[0.5, 71], [1.5, 74], [2.5, 76]],
  [[0, 79], [1.5, 76], [2.5, 74], [3.5, 71]],
  [[0, 72], [2, 76]],
  [[0.5, 79], [1, 81], [2, 79], [3, 76]],
  [[0, 74], [1.5, 71], [2.5, 67]],
  [[0.5, 69], [1, 72], [1.5, 74], [2, 76], [3, 77]],
  [[0, 74], [2, 72], [3.5, 74]],
];

/** Deterministic noise, so every visitor hears the same pressing. */
function noiseSource(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2147483648 - 1;
  };
}

export async function renderSideA(): Promise<{ channels: [Float32Array, Float32Array]; rate: number }> {
  const total = Math.ceil((BARS + LEAD) * BAR * RATE);
  const ctx = new OfflineAudioContext(2, total, RATE);
  const rand = noiseSource(33);

  const noise = ctx.createBuffer(1, RATE, RATE);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = rand();

  const room = ctx.createBuffer(2, RATE * 2, RATE);
  for (let c = 0; c < 2; c++) {
    const d = room.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = rand() * (1 - i / d.length) ** 3.2;
  }

  const master = ctx.createGain();
  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 10500;
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -22;
  glue.ratio.value = 4;
  glue.attack.value = 0.004;
  glue.release.value = 0.16;
  master.connect(glue).connect(tone).connect(ctx.destination);

  const reverb = ctx.createConvolver();
  reverb.buffer = room;
  const wet = ctx.createGain();
  wet.gain.value = 0.32;
  reverb.connect(wet).connect(master);

  /** Everything harmonic ducks under the kick. */
  const duck = ctx.createGain();
  duck.connect(master);
  duck.connect(reverb);

  const env = (t: number, peak: number, attack: number, decay: number, out: AudioNode) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(out);
    return g;
  };
  const osc = (type: OscillatorType, f: number, t: number, len: number, out: AudioNode | AudioParam) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.connect(out as AudioNode);
    o.start(t);
    o.stop(Math.min(t + len, total / RATE));
    return o;
  };
  const pan = (x: number, out: AudioNode) => {
    const p = ctx.createStereoPanner();
    p.pan.value = x;
    p.connect(out);
    return p;
  };

  /** Two-operator electric piano: a warm body and a short bell on the attack. */
  const keys = (t: number, midi: number, vel: number, len: number, x: number) => {
    const f = hz(midi);
    const out = env(t, vel, 0.006, len, pan(x, duck));
    const body = osc("sine", f, t, len + 0.1, out);
    const index = env(t, f * 1.5 * (0.6 + vel * 3), 0.002, len * 0.45, body.frequency as unknown as AudioNode);
    osc("sine", f, t, len + 0.1, index);
    osc("sine", f * 7, t, 0.3, env(t, vel * 0.16, 0.001, 0.22, out));
  };
  const mallet = (t: number, midi: number, vel: number) => {
    const f = hz(midi);
    const p = pan(0.22, duck);
    osc("sine", f, t, 1.5, env(t, vel, 0.003, 1.3, p));
    osc("sine", f * 4, t, 0.4, env(t, vel * 0.22, 0.001, 0.3, p));
  };
  const bass = (t: number, midi: number, len: number, vel: number) => {
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(900, t);
    lp.frequency.exponentialRampToValueAtTime(240, t + len);
    lp.connect(duck);
    const out = env(t, vel, 0.01, len, lp);
    osc("triangle", hz(midi), t, len + 0.1, out);
    osc("sine", hz(midi), t, len + 0.1, out);
  };
  const kick = (t: number, vel: number) => {
    const o = osc("sine", 120, t, 0.5, env(t, vel, 0.002, 0.34, master));
    o.frequency.setValueAtTime(135, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.11);
    duck.gain.setValueAtTime(1, t);
    duck.gain.linearRampToValueAtTime(0.5, t + 0.012);
    duck.gain.linearRampToValueAtTime(1, t + 0.3);
  };
  const hiss = (t: number, type: BiquadFilterType, f: number, q: number, vel: number, len: number, x: number, send = 0) => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const fl = ctx.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = f;
    fl.Q.value = q;
    const g = env(t, vel, 0.001, len, pan(x, master));
    s.connect(fl).connect(g);
    if (send) {
      const sg = ctx.createGain();
      sg.gain.value = send;
      g.connect(sg).connect(reverb);
    }
    s.start(t, (t * 7.13) % 0.6, len + 0.05);
  };

  for (let b = 0; b < BARS + LEAD; b++) {
    const bar = (b - LEAD + BARS) % BARS;
    const t0 = b * BAR;
    const { bass: root, notes } = CHORDS[bar];
    const at = (beat: number) => {
      // Off-beats sit a little late: that is the whole groove.
      const swing = Math.abs((beat % 1) - 0.5) < 0.01 ? 0.05 : 0;
      return t0 + (beat + swing) * BEAT;
    };

    notes.forEach((n, i) => {
      const x = (i - 1.5) * 0.24;
      keys(at(0) + i * 0.011, n, 0.12, 1.9, x);
      keys(at(1.5) + i * 0.006, n, 0.075, 0.7, x);
      if (bar % 2) keys(at(3.5) + i * 0.006, n, 0.06, 0.55, x);
    });
    MELODY[bar].forEach(([beat, n]) => mallet(at(beat), n, 0.11));

    bass(at(0), root, 0.8, 0.3);
    bass(at(1.5), root, 0.35, 0.2);
    bass(at(2.5), root + 7, 0.4, 0.22);
    if (bar % 2) bass(at(3.5), root + 12, 0.3, 0.16);

    kick(at(0), 0.56);
    kick(at(2), 0.48);
    if (bar % 2) kick(at(2.5), 0.34);
    [1, 3].forEach((beat) => {
      hiss(at(beat), "bandpass", 1900, 0.7, 0.42, 0.16, -0.05, 0.35);
      osc("triangle", 190, at(beat), 0.12, env(at(beat), 0.16, 0.001, 0.09, master));
    });
    for (let e = 0; e < 8; e++) hiss(at(e / 2), "highpass", 7800, 0.5, e % 2 ? 0.1 : 0.06, e === 7 ? 0.16 : 0.045, 0.3);
  }

  const mix = await ctx.startRendering();
  const from = Math.round(LEAD * BAR * RATE);
  const length = Math.round(BARS * BAR * RATE);
  const channels = [0, 1].map((c) => mix.getChannelData(c).slice(from, from + length)) as [Float32Array, Float32Array];

  // Surface noise, pressed into the loop so it scratches along with the music.
  let dust = 0;
  for (let i = 0; i < length; i++) {
    if (rand() > 0.99982) dust = rand() * 0.09;
    dust *= 0.86;
    const bed = rand() * 0.0016;
    channels[0][i] += dust + bed;
    channels[1][i] += dust * 0.7 - bed;
  }
  let peak = 0;
  for (const d of channels) for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(d[i]));
  for (const d of channels) for (let i = 0; i < length; i++) d[i] *= 0.82 / peak;
  return { channels, rate: RATE };
}
