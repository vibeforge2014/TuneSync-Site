"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createProgram, grooveTexture, rgb, watchTheme } from "../../lib/gl";
import { asset } from "../../lib/assets";
import { project, viewProjection, type Vec3 } from "../../lib/mat4";
import { NEEDLE_DEG, record } from "../../lib/record";
import { prefersReducedMotion } from "../../lib/spring";
import { MARK_INKS, markSamplers } from "./sourceMarks";
import { SOURCES } from "./sources";

const COUNT = SOURCES.length;
const HOME_SIZE = 0.56;
const FOCAL = 1 / Math.tan((40 * Math.PI) / 360);
const DISTANCE = 9;
const LOGO_TEXELS = 512;

/** Where each library floats, in fractions of the opening view. */
const WIDE: [number, number][] = [[-0.74, 0.5], [-0.38, 0.55], [0, 0.32], [0.37, 0.55], [0.75, 0.47], [0.38, -0.06], [0.03, -0.2], [0.76, -0.34]];
const TALL: [number, number][] = [[-0.56, 0.66], [0.08, 0.62], [0.66, 0.67], [-0.6, 0.34], [0.02, 0.27], [0.62, 0.36], [-0.36, -0.03], [0.42, -0.02]];

/** The logo tile faces the reader and leans a little; points and solid icon share this. */
const LEAN = `
uniform vec3 uLogo;  /* centre x, y and half size */
uniform vec2 uTurn;  /* yaw, pitch */
vec3 lean(vec2 p) {
  float cy = cos(uTurn.x), sy = sin(uTurn.x), cp = cos(uTurn.y), sp = sin(uTurn.y);
  vec3 q = vec3(p.x, p.y * cp, p.y * sp);
  return vec3(q.x * cy + q.z * sy, q.y, q.z * cy - q.x * sy) * uLogo.z;
}`;

const VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aLogo;  /* place on the logo, source, random */
layout(location = 1) in vec4 aHome;  /* mark xyz, random */
layout(location = 2) in vec2 aWave;  /* place on the waveform, -1..1 */
layout(location = 3) in vec3 aInk;   /* the logo's own colour there */
uniform mat4 uView;
uniform vec3 uHomes[${COUNT}];
uniform vec3 uInks[${COUNT}];
uniform vec3 uTips[${COUNT}];
uniform vec3 uBrand;
uniform vec2 uPointer, uWaveSize;
uniform float uGather, uWave, uNow, uTime, uSize, uBirth, uBeat, uHomeSize, uAspect, uAdd, uMaxPoint, uBars;
uniform sampler2D uGrooves;
out vec4 vInk;
${LEAN}
const float TAU = 6.2831853;

mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float ease(float k) { return k * k * k * (k * (k * 6.0 - 15.0) + 10.0); }

void main() {
  int source = int(aLogo.z + 0.5);
  float seed = aLogo.w;

  /* At home: eight libraries, each its own mark. They sway but never turn their back. */
  vec3 local = aHome.xyz;
  local.xz = turn(0.36 * sin(uTime * 0.55 + aLogo.z * 1.3)) * local.xz;
  local.yz = turn(0.12 * sin(uTime * 0.4 + aLogo.z)) * local.yz;
  local *= 1.0 + 0.012 * sin(uTime * 1.3 + aHome.w * TAU);
  vec3 home = uHomes[source] * mix(0.35, 1.0, uBirth) + local * uHomeSize * mix(2.6, 1.0, uBirth);
  home.y += sin(uTime * 0.6 + aLogo.z * 2.1) * 0.05;

  /* One library after another is drawn in, trailing a ribbon of its own colour. */
  float wait = aLogo.z / ${COUNT.toFixed(1)} * 0.36 + seed * seed * 0.14;
  float k = clamp((uGather - wait) / 0.5, 0.0, 1.0);
  float e = ease(k);

  /* A full turn around the logo while closing in on it: a spiral that ends where it should. */
  vec3 centre = vec3(uLogo.xy, 0.0);
  vec3 p = mix(home - centre, lean(aLogo.xy), e);
  /* Keep clear of the middle on the way in, so the ribbons stay apart. */
  p.xy += normalize(home.xy - centre.xy + 1e-3) * sin(e * 3.14159) * (0.5 + 0.9 * fract(aLogo.z * 0.375));
  p.xy = turn(-TAU * smoothstep(0.0, 1.0, k)) * p.xy;
  p.z += sin(k * 3.14159) * (seed - 0.35) * 1.3;
  p += centre;

  /* Once the logo is solid its points are free, and leave as the music. */
  float w = ease(clamp((uWave - abs(aWave.x) * 0.3 - aHome.w * 0.16) / 0.54, 0.0, 1.0));
  float bar = (floor(abs(aWave.x) * uBars) + 0.5) / uBars;
  float slot = uNow + bar * 0.34;
  float level = textureLod(uGrooves, vec2(slot, 0.08), 0.0).r * 0.55
              + textureLod(uGrooves, vec2(slot, 0.4), 0.0).r * 0.5
              + textureLod(uGrooves, vec2(slot, 0.8), 0.0).r * 0.25;
  /* Neighbouring bars differ, as in any waveform. */
  float jag = 0.35 + 0.65 * fract(sin(floor(abs(aWave.x) * uBars) * 12.9898) * 43758.5453);
  float tall = 0.04 + level * jag * (1.15 + 0.3 * uBeat) * (1.0 - 0.5 * bar * bar);
  float across = bar + (fract(abs(aWave.x) * uBars) - 0.5) * 0.46 / uBars;
  vec3 wave = vec3(sign(aWave.x) * mix(uLogo.z * 1.04, uWaveSize.x, across), uLogo.y + aWave.y * tall * uWaveSize.y, -0.12);
  p = mix(p, wave, w);
  p.y += sin(w * 3.14159) * (seed - 0.5) * 0.9;

  gl_Position = uView * vec4(p, 1.0);

  /* Points step aside for the pointer, except where they hold the logo together. */
  float held = e * (1.0 - w);
  vec2 ndc = gl_Position.xy / gl_Position.w;
  vec2 away = (ndc - uPointer) * vec2(uAspect, 1.0);
  float push = exp(-dot(away, away) * 26.0) * 0.085 * (1.0 - held);
  gl_Position.xy += normalize(away + 1e-4) / vec2(uAspect, 1.0) * push * gl_Position.w;

  /* Settled points swell, so the logo reads as a surface rather than dust. */
  float size = uSize * mix((0.72 + 0.6 * seed) * (1.0 + 0.7 * sin(k * 3.14159) + 0.35 * w), 1.75, held) / gl_Position.w;
  gl_PointSize = clamp(size, 1.0, uMaxPoint);
  float alpha = 0.92 * uBirth * mix(0.6, 1.0, max(max(held, w), sin(k * 3.14159)));

  vec3 own = mix(uInks[source], uTips[source], smoothstep(-0.7, 0.7, aHome.x - aHome.y));
  vec3 ink = mix(mix(own, aInk, smoothstep(0.55, 1.0, k)), uBrand, w);
  vInk = vec4(ink * alpha, alpha * (1.0 - uAdd * 0.42 * (1.0 - max(held, w))));
}`;

const FRAGMENT = `#version 300 es
precision mediump float;
in vec4 vInk;
out vec4 color;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = 1.0 - smoothstep(0.36, 0.5, d);
  if (a <= 0.0) discard;
  color = vInk * a;
}`;

/** The app icon itself, which the points turn into, with a glow that follows the beat. */
const ICON_VERTEX = `#version 300 es
precision highp float;
uniform mat4 uView;
out vec2 vAt;
${LEAN}
void main() {
  vAt = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0) * 2.4;
  gl_Position = uView * vec4(vec3(uLogo.xy, 0.0) + lean(vAt), 1.0);
}`;

const ICON_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vAt;
uniform sampler2D uIcon;
uniform vec3 uBrand;
uniform float uSolid, uBeat, uAdd;
out vec4 color;
void main() {
  vec2 q = abs(vAt);
  float d = pow(pow(q.x, 5.0) + pow(q.y, 5.0), 0.2) - 1.0;
  float tile = 1.0 - smoothstep(-fwidth(d), 0.0, d);
  float glow = exp(-max(d, 0.0) * 3.4) * smoothstep(1.4, 0.5, d) * (0.26 + 0.3 * uBeat) * mix(0.6, 1.0, uAdd);
  vec4 icon = vec4(texture(uIcon, vec2(vAt.x, -vAt.y) * 0.5 + 0.5).rgb, 1.0);
  color = mix(vec4(uBrand * glow, glow * (1.0 - 0.7 * uAdd)), icon, tile) * uSolid;
}`;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Interleaved points: place on the logo, home position, place on the waveform. */
const FLOATS = 10;
function points(total: number, marks: ReturnType<typeof markSamplers>) {
  const data = new Float32Array(total * FLOATS);
  let s = 7;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  let n = 0;
  for (let i = 0; i < total; i++) {
    // An even, low-discrepancy fill of the icon's shape, so the logo has no holes.
    let lx: number;
    let ly: number;
    do {
      n++;
      lx = ((n * 0.7548776662466927) % 1) * 2 - 1;
      ly = ((n * 0.5698402909980532) % 1) * 2 - 1;
    } while (Math.abs(lx) ** 5 + Math.abs(ly) ** 5 > 0.97);
    const source = Math.floor(rand() * COUNT);
    const [x, y] = marks[source].sample(rand);
    data.set([lx, ly, source, rand(), x, y, (rand() - 0.5) * 0.07, rand(), rand() * 2 - 1, rand() * 2 - 1], i * FLOATS);
  }
  return data;
}

/** The icon's colour under every point. */
function logoInks(data: Float32Array, pixels: Uint8ClampedArray) {
  const total = data.length / FLOATS;
  const inks = new Uint8Array(total * 4);
  const texel = (v: number) => Math.min(LOGO_TEXELS - 1, Math.floor((v * 0.5 + 0.5) * LOGO_TEXELS));
  for (let i = 0; i < total; i++) {
    const at = (texel(-data[i * FLOATS + 1]) * LOGO_TEXELS + texel(data[i * FLOATS])) * 4;
    inks.set(pixels.subarray(at, at + 4), i * 4);
  }
  return inks;
}

/**
 * "Spread across half a dozen apps", then not. Eight point clouds — one per
 * source — spiral into the TuneSync logo as the page scrolls. The logo turns
 * solid and steps back below the words, and its points leave as a waveform cut
 * from the hero record's groove map: if that record is playing, it moves live.
 */
export default function GatherScene({ children }: { children: ReactNode }) {
  const root = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    const canvas = canvasRef.current;
    const labels = labelsRef.current;
    if (!el || !canvas || !labels) return;
    // Reduced motion and no-WebGL2 readers get the plain editorial section.
    const plain = () => {
      el.dataset.plain = "";
    };
    if (prefersReducedMotion()) return plain();
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance" });
    if (!gl) return plain();
    const built = createProgram(gl, VERTEX, FRAGMENT);
    if (!built) return plain();
    const { program, uniform } = built;
    const solidIcon = createProgram(gl, ICON_VERTEX, ICON_FRAGMENT);
    if (!solidIcon) return plain();

    const small = window.innerWidth < 768;
    const total = small ? 38000 : 96000;
    const marks = markSamplers();
    const data = points(total, marks);
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    const inkBuffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    for (const [i, size, offset] of [[0, 4, 0], [1, 4, 16], [2, 2, 32]]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, FLOATS * 4, offset);
    }
    gl.vertexAttrib3f(3, 0.97, 0.38, 0.24);
    gl.bindVertexArray(null);
    const grooves = grooveTexture(gl);

    // The icon is the one in the header, so it is normally in the cache already.
    const icon = gl.createTexture();
    let iconReady = false;
    let gone = false;
    const image = new Image();
    image.src = asset("/logo-dark.png");
    image
      .decode()
      .then(() => {
        if (gone || gl.isContextLost()) return;
        const c = document.createElement("canvas");
        c.width = c.height = LOGO_TEXELS;
        const ctx = c.getContext("2d", { willReadFrequently: true })!;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(image, 0, 0, LOGO_TEXELS, LOGO_TEXELS);
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, inkBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, logoInks(data, ctx.getImageData(0, 0, LOGO_TEXELS, LOGO_TEXELS).data), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(3);
        gl.vertexAttribPointer(3, 3, gl.UNSIGNED_BYTE, true, 4, 0);
        gl.bindVertexArray(null);
        gl.bindTexture(gl.TEXTURE_2D, icon);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        iconReady = true;
      })
      .catch(() => {});

    let inks = new Float32Array(COUNT * 3);
    let tips = inks;
    let brand = rgb("#e76f51");
    let glow = 1;
    const unwatch = watchTheme((dark, token) => {
      const mode = dark ? "dark" : "light";
      inks = new Float32Array(MARK_INKS.flatMap((ink) => rgb(ink[mode])));
      tips = new Float32Array(MARK_INKS.flatMap((ink) => rgb((ink.tip ?? ink)[mode])));
      brand = token("--brand");
      glow = dark ? 1 : 0;
      MARK_INKS.forEach((ink, i) => (labels.children[i] as HTMLElement).style.setProperty("--ink", ink[mode]));
    });

    let width = 0;
    let height = 0;
    let homes: Vec3[] = [];
    let homeSize = HOME_SIZE;
    let halfW = 1;
    let halfH = 1;
    /** The logo's place while it forms, and below the closing words: centre y, half size. */
    let formed: [number, number] = [0, 1];
    let docked: [number, number] = [0, 1];
    let waveHeight = 1;
    let bars = 1;
    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      halfH = DISTANCE / FOCAL;
      halfW = (halfH * width) / height;
      const tall = width / height < 0.95;
      homes = (tall ? TALL : WIDE).map(([x, y]) => [x * halfW, y * halfH, 0.001] as Vec3);
      // Tall screens stack three rows, so a mark must also leave room for the label above it.
      homeSize = Math.min(HOME_SIZE, halfW * 0.21, tall ? halfH * 0.12 : Infinity);
      const unit = (2 * halfH) / Math.max(1, height); // world units per CSS pixel
      formed = [-0.04 * halfH, Math.min(halfH * 0.36, halfW * 0.52)];
      const words = el.querySelector<HTMLElement>(".gather-close");
      const top = words ? words.offsetTop + words.offsetHeight : height * 0.4;
      const room = Math.max(120, height - top);
      docked = [halfH - (top + room * 0.5) * unit, Math.min(room * 0.24 * unit, halfW * 0.4)];
      waveHeight = room * 0.4 * unit;
      // One bar every 11 px on either side of the logo.
      bars = Math.max(6, Math.round((halfW - docked[1]) / unit / 11));
    };

    let progress = -1;
    let born = 0;
    let mx = 0;
    let my = 0;
    let tmx = 0;
    let tmy = 0;
    let pointer: [number, number] = [9, 9];

    const draw = (now: number, dt: number) => {
      if (gl.isContextLost() || !height) return;
      const box = el.getBoundingClientRect();
      const target = clamp01(-box.top / Math.max(1, box.height - height));
      progress = progress < 0 ? target : progress + (target - progress) * (1 - Math.exp(-dt / 110));
      if (!born && box.top < window.innerHeight * 0.75) born = now;
      const birth = born ? 1 - (1 - clamp01((now - born) / 1700)) ** 4 : 0;
      mx += (tmx - mx) * (1 - Math.exp(-dt / 260));
      my += (tmy - my) * (1 - Math.exp(-dt / 260));

      const gather = clamp01((progress - 0.08) / 0.5);
      const solid = iconReady ? smooth(0.56, 0.63, progress) : 0;
      const dock = smooth(0.66, 0.88, progress);
      const wave = clamp01((progress - 0.66) / 0.28);

      const aspect = width / height;
      const eye: Vec3 = [mx * 0.35, my * 0.2 + 0.001, DISTANCE];
      const view = viewProjection(eye, [0, 0, 0], FOCAL, aspect);
      const logo: Vec3 = [0, mix(formed[0], docked[0], dock), mix(formed[1], docked[1], dock) * (1 + 0.03 * record.beat)];
      const seconds = (now / 1000) % 3600;
      const yaw = -0.8 * (1 - smooth(0.4, 0.66, progress)) + mx * 0.3 + 0.07 * Math.sin(seconds * 0.7);
      const pitch = -my * 0.22 + 0.04 * Math.sin(seconds * 0.53);

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.activeTexture(gl.TEXTURE0);
      grooves.sync();
      gl.uniformMatrix4fv(uniform("uView"), false, view);
      gl.uniform3fv(uniform("uHomes"), homes.flat());
      gl.uniform3fv(uniform("uInks"), inks);
      gl.uniform3fv(uniform("uTips"), tips);
      gl.uniform3fv(uniform("uBrand"), brand);
      gl.uniform3fv(uniform("uLogo"), logo);
      gl.uniform2f(uniform("uTurn"), yaw, pitch);
      gl.uniform2f(uniform("uPointer"), pointer[0], pointer[1]);
      gl.uniform2f(uniform("uWaveSize"), halfW * 1.04, waveHeight);
      gl.uniform1f(uniform("uBars"), bars);
      gl.uniform1f(uniform("uGather"), gather);
      gl.uniform1f(uniform("uWave"), wave);
      // The groove under the needle right now sits next to the logo; older ones are further out.
      gl.uniform1f(uniform("uNow"), ((((NEEDLE_DEG - record.angle) % 360) + 360) % 360) / 360);
      gl.uniform1f(uniform("uTime"), seconds);
      gl.uniform1f(uniform("uSize"), canvas.height * (small ? 0.0135 : 0.0125));
      gl.uniform1f(uniform("uBirth"), birth);
      gl.uniform1f(uniform("uBeat"), record.beat);
      gl.uniform1f(uniform("uHomeSize"), homeSize);
      gl.uniform1f(uniform("uAspect"), aspect);
      gl.uniform1f(uniform("uAdd"), glow);
      gl.uniform1f(uniform("uMaxPoint"), canvas.height * 0.03);
      gl.drawArrays(gl.POINTS, 0, total);

      if (solid > 0) {
        gl.useProgram(solidIcon.program);
        gl.bindTexture(gl.TEXTURE_2D, icon);
        gl.uniformMatrix4fv(solidIcon.uniform("uView"), false, view);
        gl.uniform3fv(solidIcon.uniform("uLogo"), logo);
        gl.uniform2f(solidIcon.uniform("uTurn"), yaw, pitch);
        gl.uniform3fv(solidIcon.uniform("uBrand"), brand);
        gl.uniform1f(solidIcon.uniform("uSolid"), solid);
        gl.uniform1f(solidIcon.uniform("uBeat"), record.beat);
        gl.uniform1f(solidIcon.uniform("uAdd"), glow);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      const named = birth * (1 - smooth(0.05, 0.16, progress));
      labels.style.opacity = named.toFixed(3);
      if (named > 0)
        homes.forEach((home, i) => {
          const [x, y] = project(view, [home[0], home[1] - homeSize * (marks[i].half + 0.32), home[2]]);
          (labels.children[i] as HTMLElement).style.transform =
            `translate3d(${((x + 1) / 2) * width}px, ${((1 - y) / 2) * height}px, 0) translateX(-50%)`;
        });
      el.style.setProperty("--open", (1 - smooth(0.14, 0.3, progress)).toFixed(3));
      el.style.setProperty("--close", smooth(0.76, 0.93, progress).toFixed(3));
      el.toggleAttribute("data-closing", progress > 0.8);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const r = canvas.getBoundingClientRect();
      tmx = ((e.clientX - r.left) / r.width) * 2 - 1;
      tmy = 1 - ((e.clientY - r.top) / r.height) * 2;
      pointer = [tmx, tmy];
    };
    const onLeave = () => {
      tmx = tmy = 0;
      pointer = [9, 9];
    };
    const onLost = (e: Event) => {
      e.preventDefault();
      plain();
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    let release: (() => void) | null = null;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) release ??= record.onFrame(draw);
        else {
          release?.();
          release = null;
          progress = -1;
        }
      },
      { rootMargin: "10% 0px" },
    );
    io.observe(el);
    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("webglcontextlost", onLost);

    return () => {
      gone = true;
      release?.();
      io.disconnect();
      ro.disconnect();
      unwatch();
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("webglcontextlost", onLost);
      gl.deleteProgram(program);
      gl.deleteProgram(solidIcon.program);
      gl.deleteBuffer(buffer);
      gl.deleteBuffer(inkBuffer);
      gl.deleteTexture(icon);
      gl.deleteTexture(grooves.texture);
      gl.deleteVertexArray(vao);
    };
  }, []);

  return (
    <section ref={root} className="gather">
      <div className="gather-stage">
        <canvas ref={canvasRef} className="gather-canvas" aria-hidden />
        <div ref={labelsRef} className="gather-labels" aria-hidden>
          {SOURCES.map((source) => (
            <span key={source}>{source}</span>
          ))}
        </div>
        {children}
      </div>
    </section>
  );
}
