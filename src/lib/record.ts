import { renderSideA } from "./record-music";
import { prefersReducedMotion } from "./spring";

/**
 * The one record on the page. It owns the physics (motor, hand, needle), the
 * sound, and the "groove map" — a polar spectrogram the needle writes as the
 * disc turns under it. The hero draws that map as light in the vinyl and the
 * gather scene draws it as a waveform, so both always show the same pressing.
 */

/** One revolution every 34 s when nobody is playing it. Degrees per ms. */
const IDLE_SPEED = 360 / 34000;
/** 33⅓ rpm. */
const PLAY_SPEED = 0.2;
/** Where the needle meets the disc, in screen degrees (clockwise from 3 o'clock). */
export const NEEDLE_DEG = 227;

export const SLOTS = 512;
export const BANDS = 32;

const DECK_WORKLET = `
class Deck extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [{ name: 'rate', defaultValue: 0, minValue: -16, maxValue: 16, automationRate: 'a-rate' }];
  }
  constructor() {
    super();
    this.pos = 0;
    this.port.onmessage = (e) => { this.ch = e.data; };
  }
  process(_, [out], { rate }) {
    if (!this.ch) return true;
    const n = this.ch[0].length;
    for (let i = 0; i < out[0].length; i++) {
      this.pos = (this.pos + (rate.length > 1 ? rate[i] : rate[0]) * RATIO) % n;
      if (this.pos < 0) this.pos += n;
      const k = Math.floor(this.pos), f = this.pos - k;
      for (let c = 0; c < out.length; c++) {
        const d = this.ch[c];
        const a = d[(k - 1 + n) % n], b = d[k % n], e = d[(k + 1) % n], g = d[(k + 2) % n];
        out[c][i] = b + 0.5 * f * (e - a + f * (2 * a - 5 * b + 4 * e - g + f * (3 * (b - e) + g - a)));
      }
    }
    return true;
  }
}
registerProcessor('deck', Deck);`;

type Sound = {
  ctx: AudioContext;
  rate: AudioParam;
  gain: GainNode;
  analyser: AnalyserNode;
};
type Frame = (now: number, dt: number) => void;

/** What the grooves hold before anything has been played: the same three-spoke rhythm, by hand. */
function blankPressing() {
  const map = new Uint8Array(SLOTS * BANDS);
  for (let b = 0; b < BANDS; b++) {
    const y = b / (BANDS - 1);
    for (let s = 0; s < SLOTS; s++) {
      const u = s / SLOTS;
      const spoke = Math.pow(Math.abs(Math.cos(u * Math.PI * 3)), 14) * (1 - y) ** 1.5;
      const eighths = Math.pow(Math.abs(Math.sin(u * Math.PI * 6 + 0.6)), 8) * y * 0.55;
      const body = (0.5 + 0.5 * Math.sin(u * Math.PI * 2 * (2 + (b % 5)) + b * 1.7)) * Math.exp(-(((y - 0.38) / 0.24) ** 2)) * 0.55;
      map[b * SLOTS + s] = Math.min(255, (spoke * 0.95 + eighths + body + 0.04) * 235);
    }
  }
  return map;
}

class RecordDeck {
  angle = 0;
  speed = IDLE_SPEED;
  playing = false;
  dragging = false;
  /** 0–1, jumps on each kick and falls away. */
  beat = 0;
  /** 0–1, eases in while the needle is down. */
  presence = 0;
  /** Start times (performance.now) of recent ripples through the room. */
  ripples = [-1e6, -1e6, -1e6, -1e6];
  readonly grooves = blankPressing();
  /** Bumped whenever `grooves` changes, so scenes only upload when needed. */
  pressing = 1;

  private sound: Sound | null = null;
  private loading: Promise<Sound> | null = null;
  private frames = new Set<Frame>();
  private listeners = new Set<() => void>();
  private raf = 0;
  private last = 0;
  private handAngle = 0;
  private lastSlot = -1;
  private bins: Uint8Array<ArrayBuffer> = new Uint8Array(1024);
  private bands = new Float32Array(BANDS);
  private prevBands = new Float32Array(BANDS);
  /** Loudest each band has been lately, so quiet treble cuts as deep as the bass. */
  private bandPeaks = new Float32Array(BANDS).fill(0.3);
  private lowAverage = 0;
  private lastKick = 0;
  private request = 0;

  /** Run `frame` every animation frame until the returned function is called. */
  onFrame(frame: Frame) {
    this.frames.add(frame);
    this.wake();
    return () => {
      this.frames.delete(frame);
    };
  }
  /** For React: notified when `playing` changes. */
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  isPlaying = () => this.playing;
  /** The spectrum under the needle right now, low to high, 0–1. */
  liveBands = (): Readonly<Float32Array> => this.bands;

  /** Synthesise ahead of time — called on hover, so the drop itself is instant. */
  prepare() {
    return (pressing ??= renderSideA());
  }

  async play() {
    if (this.playing) return;
    const id = ++this.request;
    this.setPlaying(true);
    this.ripple();
    try {
      // The context must be created and resumed inside the gesture.
      this.loading ??= this.build();
      const sound = await this.loading;
      if (id !== this.request) return;
      await sound.ctx.resume();
      if (id !== this.request) return;
      this.sound = sound;
      const t = sound.ctx.currentTime;
      sound.gain.gain.cancelScheduledValues(t);
      sound.gain.gain.setTargetAtTime(0.85, t, 0.05);
    } catch {
      this.loading = null;
      if (id === this.request) this.stop();
    }
  }

  stop() {
    if (!this.playing) return;
    this.request++;
    this.setPlaying(false);
    const sound = this.sound;
    if (!sound) return;
    // Cut the motor, not the sound: the music winds down with the platter.
    const t = sound.ctx.currentTime;
    sound.gain.gain.cancelScheduledValues(t);
    sound.gain.gain.setTargetAtTime(0, t + 0.12, 0.28);
    const id = this.request;
    window.setTimeout(() => {
      if (id === this.request) void sound.ctx.suspend();
    }, 1800);
  }

  toggle() {
    if (this.playing) this.stop();
    else void this.play();
  }

  grab() {
    this.dragging = true;
    this.speed = 0;
    this.handAngle = this.angle;
    this.wake();
  }
  drag(delta: number) {
    this.angle += delta;
  }
  release() {
    this.dragging = false;
    this.speed = Math.max(-2.4, Math.min(2.4, this.speed));
    this.wake();
  }
  nudge(amount: number) {
    // A played record keeps its pitch; only an idle one rides the scroll.
    if (this.dragging || this.playing || prefersReducedMotion()) return;
    this.speed += amount;
  }
  ripple() {
    this.ripples = [performance.now(), ...this.ripples.slice(0, 3)];
  }

  private setPlaying(on: boolean) {
    this.playing = on;
    this.listeners.forEach((fn) => fn());
    this.wake();
  }

  private async build(): Promise<Sound> {
    const ctx = new AudioContext({ latencyHint: "interactive" });
    void ctx.resume();
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.55;
    analyser.minDecibels = -92;
    analyser.maxDecibels = -18;

    const { channels, rate } = await this.prepare();
    const url = URL.createObjectURL(
      new Blob([DECK_WORKLET.replace("RATIO", String(rate / ctx.sampleRate))], { type: "text/javascript" }),
    );
    try {
      await ctx.audioWorklet.addModule(url);
    } finally {
      URL.revokeObjectURL(url);
    }
    const deck = new AudioWorkletNode(ctx, "deck", { numberOfInputs: 0, outputChannelCount: [2] });
    deck.port.postMessage(channels);
    deck.connect(gain).connect(analyser).connect(ctx.destination);

    // One thing plays at a time: the film takes over the moment it has sound.
    const yieldTo = (e: Event) => {
      const el = e.target;
      if (el instanceof HTMLMediaElement && !el.muted && !el.paused) this.stop();
    };
    document.addEventListener("play", yieldTo, true);
    document.addEventListener("volumechange", yieldTo, true);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.stop();
    });
    return { ctx, rate: deck.parameters.get("rate")!, gain, analyser };
  }

  private wake() {
    if (this.raf || typeof window === "undefined") return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.raf = 0;
    const dt = Math.min(48, Math.max(1, now - this.last));
    this.last = now;
    const still = prefersReducedMotion();

    if (this.dragging) {
      const v = (this.angle - this.handAngle) / dt;
      this.speed += (v - this.speed) * (1 - Math.exp(-dt / 22));
    } else {
      const target = still ? 0 : this.playing ? PLAY_SPEED : IDLE_SPEED;
      // First-order motor: a frame-rate independent pull toward speed.
      this.speed += (target - this.speed) * (1 - Math.exp((-dt / 1000) * (this.playing ? 3.4 : 1.6)));
      this.angle += this.speed * dt;
    }
    this.handAngle = this.angle;
    this.presence += ((this.playing ? 1 : 0) - this.presence) * (1 - Math.exp(-dt / 320));
    this.beat *= Math.exp(-dt / 170);

    const s = this.sound;
    if (s && s.ctx.state === "running") {
      const rate = still && !this.dragging ? (this.playing ? 1 : 0) : this.speed / PLAY_SPEED;
      s.rate.setTargetAtTime(Math.max(-12, Math.min(12, rate)), s.ctx.currentTime, 0.012);
      if (this.playing) this.cut(s.analyser, now);
    }

    this.frames.forEach((fn) => fn(now, dt));
    if (this.frames.size || this.playing || this.presence > 0.01) this.raf = requestAnimationFrame(this.tick);
  };

  /** Read the spectrum and cut it into the slots that just passed under the needle. */
  private cut(analyser: AnalyserNode, now: number) {
    analyser.getByteFrequencyData(this.bins);
    const { bands, prevBands, bins } = this;
    prevBands.set(bands);
    const usable = 560; // ≈ 12 kHz
    for (let b = 0; b < BANDS; b++) {
      const from = Math.floor(usable ** (b / BANDS));
      const to = Math.max(from + 1, Math.floor(usable ** ((b + 1) / BANDS)));
      let sum = 0;
      for (let i = from; i < to; i++) sum += bins[i];
      const v = sum / (to - from) / 255;
      this.bandPeaks[b] = Math.max(v, 0.12, this.bandPeaks[b] * 0.9985);
      // Contrast, so quiet stretches read as flat vinyl between the peaks.
      bands[b] = Math.max(0, v / this.bandPeaks[b] - 0.3) ** 1.6 * 1.6;
    }

    const low = (bins[2] + bins[3] + bins[4]) / 765;
    if (low - this.lowAverage > 0.1 && now - this.lastKick > 280) {
      this.lastKick = now;
      this.beat = 1;
      this.ripple();
    }
    this.lowAverage += (low - this.lowAverage) * 0.12;

    const turn = (((NEEDLE_DEG - this.angle) % 360) + 360) % 360;
    const slot = Math.floor((turn / 360) * SLOTS) % SLOTS;
    if (slot === this.lastSlot) return;
    if (this.lastSlot < 0) this.lastSlot = slot;
    let span = slot - this.lastSlot;
    if (span > SLOTS / 2) span -= SLOTS;
    if (span < -SLOTS / 2) span += SLOTS;
    const steps = Math.abs(span);
    for (let i = 1; i <= steps; i++) {
      const at = (this.lastSlot + Math.sign(span) * i + SLOTS) % SLOTS;
      const f = (i / steps) ** 2 * (3 - (2 * i) / steps);
      for (let b = 0; b < BANDS; b++) this.grooves[b * SLOTS + at] = (prevBands[b] + (bands[b] - prevBands[b]) * f) * 255;
    }
    this.lastSlot = slot;
    this.pressing++;
  }
}

let pressing: ReturnType<typeof renderSideA> | null = null;

export const record = new RecordDeck();
