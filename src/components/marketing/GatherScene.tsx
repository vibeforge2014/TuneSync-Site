"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createProgram, grooveTexture, rgb, watchTheme } from "../../lib/gl";
import { project, viewProjection, type Vec3 } from "../../lib/mat4";
import { record } from "../../lib/record";
import { prefersReducedMotion } from "../../lib/spring";
import { SOURCES } from "./sources";

const COUNT = SOURCES.length;
const RADIUS = 2.6;
const HOME_SIZE = 0.52;
const FOCAL = 1 / Math.tan((40 * Math.PI) / 360);

/** Where each library floats, in fractions of the opening view. */
const WIDE: [number, number][] = [[-0.74, 0.5], [-0.38, 0.55], [0, 0.32], [0.37, 0.55], [0.75, 0.47], [0.38, -0.06], [0.76, -0.34]];
const TALL: [number, number][] = [[-0.56, 0.66], [0.08, 0.62], [0.66, 0.67], [-0.6, 0.34], [0.02, 0.27], [0.62, 0.36], [0.42, -0.02]];
/** One colour per library; it becomes that library's track on the record. */
const DARK_INKS = ["#f0643c", "#8fd3dc", "#b4a6f0", "#d9ed83", "#f3efe6", "#f2a27c", "#7fbfa8"];
/** How far below its centre each shape ends, in shape sizes, so labels sit snug. */
const DROP = [1.35, 1.35, 0.8, 1.35, 1.45, 1.35, 1.2];
const LIGHT_INKS = ["#d94f28", "#1f6f86", "#6b5bbd", "#7d8c22", "#1b1b18", "#b9381d", "#2f5d50"];

const VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aDisc;  /* radius, angle, source, random */
layout(location = 1) in vec4 aHome;  /* local shape xyz, random */
uniform mat4 uView;
uniform vec3 uHomes[${COUNT}];
uniform vec3 uInks[${COUNT}];
uniform vec3 uLabel;
uniform vec2 uPointer;
uniform float uGather, uRelief, uAngle, uTime, uSize, uBirth, uFocus, uBeat, uHomeSize, uAspect, uAdd, uMaxPoint;
uniform sampler2D uGrooves;
out vec4 vInk;

const float TAU = 6.2831853;

mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

void main() {
  int source = int(aDisc.z + 0.5);
  float r = aDisc.x, seed = aDisc.w;

  /* At home: seven libraries, seven shapes, each turning on its own. */
  vec3 local = aHome.xyz;
  float spin = uTime * (0.22 + 0.05 * aDisc.z) + aDisc.z * 1.3;
  local.xz = turn(spin) * local.xz;
  local.yz = turn(0.42 + 0.12 * sin(uTime * 0.4 + aDisc.z)) * local.yz;
  local *= 1.0 + 0.05 * sin(uTime * 1.3 + aHome.w * TAU);
  vec3 home = uHomes[source] * mix(0.35, 1.0, uBirth) + local * uHomeSize * mix(2.6, 1.0, uBirth);
  home.y += sin(uTime * 0.6 + aDisc.z * 2.1) * 0.05;

  /* The outer grooves are wound first; each point leaves when its turn comes. */
  float wait = (1.0 - r) * 0.52 + seed * 0.14;
  float k = clamp((uGather - wait) / 0.34, 0.0, 1.0);
  float e = k * k * k * (k * (k * 6.0 - 15.0) + 10.0);

  /* Fly in cylindrical space, so the paths wind around the spindle. */
  float rh = length(home.xz);
  float ah = atan(home.z, home.x);
  float goal = aDisc.y + uAngle;
  float sweep = mod(goal - ah, TAU) + TAU;
  float a = ah + sweep * e;
  float rho = mix(rh, r * ${RADIUS.toFixed(1)}, e) + sin(k * 3.14159) * (0.5 + seed * 0.9);
  vec3 p = vec3(cos(a) * rho, mix(home.y, 0.0, e) + sin(k * 3.14159) * (seed - 0.3) * 0.9, sin(a) * rho);

  /* The music, as landscape. */
  float band = clamp((0.965 - r) / 0.54, 0.0, 1.0);
  float groove = textureLod(uGrooves, vec2(aDisc.y / TAU, band), 0.0).r * step(0.4, r);
  float lift = pow(groove, 1.35) * uRelief * smoothstep(0.7, 1.0, k);
  p.y += lift * (0.74 + 0.14 * uBeat);

  gl_Position = uView * vec4(p, 1.0);

  /* Points step aside for the pointer. */
  vec2 ndc = gl_Position.xy / gl_Position.w;
  vec2 away = (ndc - uPointer) * vec2(uAspect, 1.0);
  float push = exp(-dot(away, away) * 26.0) * 0.085 * (1.0 - e * 0.55);
  gl_Position.xy += normalize(away + 1e-4) / vec2(uAspect, 1.0) * push * gl_Position.w;

  /* Depth of field: out of focus means larger and fainter, never sharper. */
  float depth = gl_Position.w;
  /* Settled points swell a touch, so a groove reads as a line rather than dust. */
  float base = uSize * (0.72 + 0.6 * seed) * mix(1.0, 1.35, e * (1.0 - uRelief)) / depth;
  float blur = abs(depth - uFocus) / depth * uSize * 0.34 * uRelief;
  float size = clamp(base + blur, 1.0, uMaxPoint);
  gl_PointSize = size;
  float alpha = clamp(base * base / (size * size), 0.05, 1.0) * 0.92 * uBirth * mix(0.6, 1.0, e);
  alpha *= mix(1.0, 0.62 + 0.38 * smoothstep(0.02, 0.3, lift), uRelief);

  vec3 ink = r < 0.38 ? mix(uInks[source], uLabel, e) : uInks[source];
  ink = mix(ink, mix(ink, vec3(1.0), 0.3), smoothstep(0.35, 0.95, lift) * uAdd);
  vInk = vec4(ink * alpha, alpha * (1.0 - uAdd * 0.42));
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

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Seven unit-sized solids: cloud, server cube, ring, helix, crystal, disk stack, folders. */
function homeShape(source: number, u: number, v: number, w: number): Vec3 {
  const a = u * Math.PI * 2;
  switch (source) {
    case 0: {
      const y = v * 2 - 1;
      const s = Math.sqrt(1 - y * y);
      return [Math.cos(a) * s, y, Math.sin(a) * s];
    }
    case 1: {
      const face = Math.floor(w * 6);
      const p = [u * 1.5 - 0.75, v * 1.5 - 0.75];
      const side = face % 2 ? 0.75 : -0.75;
      return face < 2 ? [side, p[0], p[1]] : face < 4 ? [p[0], side, p[1]] : [p[0], p[1], side];
    }
    case 2: {
      const b = v * Math.PI * 2;
      const q = 0.76 + Math.cos(b) * 0.24;
      return [Math.cos(a) * q, Math.sin(b) * 0.24, Math.sin(a) * q];
    }
    case 3: {
      const t = u * Math.PI * 5 + (w > 0.5 ? Math.PI : 0);
      const s = 0.56 + (v - 0.5) * 0.16;
      return [Math.cos(t) * s, u * 2 - 1, Math.sin(t) * s];
    }
    case 4: {
      // Octahedron: fold a random direction onto |x|+|y|+|z| = 1.
      const y = v * 2 - 1;
      const s = Math.sqrt(1 - y * y);
      const d: Vec3 = [Math.cos(a) * s, y, Math.sin(a) * s];
      const l = Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]);
      return [(d[0] / l) * 1.15, (d[1] / l) * 1.15, (d[2] / l) * 1.15];
    }
    case 5: {
      const s = 0.3 + Math.sqrt(v) * 0.55;
      return [Math.cos(a) * s, (Math.floor(w * 4) - 1.5) * 0.4, Math.sin(a) * s];
    }
    default:
      return [u * 1.6 - 0.8, v * 1.2 - 0.6, (Math.floor(w * 3) - 1) * 0.55];
  }
}

/** Interleaved points: disc position first, home position second. */
function points(total: number) {
  const data = new Float32Array(total * 8);
  let s = 7;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const RINGS = 9; // per track
  for (let i = 0; i < total; i++) {
    let source: number;
    let r: number;
    if (rand() < 0.06) {
      source = Math.floor(rand() * COUNT);
      r = Math.sqrt(mix(0.045 ** 2, 0.36 ** 2, rand()));
    } else {
      // Uniform over the disc's area, then snapped to a groove; a run-out gap closes each track.
      const track = ((0.96 - Math.sqrt(mix(0.43 ** 2, 0.96 ** 2, rand()))) / 0.53) * COUNT;
      source = Math.min(COUNT - 1, Math.floor(track));
      const ring = Math.floor((track - source) * RINGS);
      r = 0.96 - ((source + (ring + 0.5) / (RINGS + 1.6)) / COUNT) * 0.53 + (rand() - 0.5) * 0.001;
    }
    data.set([r, rand() * Math.PI * 2, source, rand()], i * 8);
    data.set([...homeShape(source, rand(), rand(), rand()), rand()], i * 8 + 4);
  }
  return data;
}

/**
 * "Spread across half a dozen apps", then not. Seven point clouds — one per
 * source — are wound groove by groove into a single record as the page scrolls,
 * and the camera drops to its surface, where the hero record's groove map stands
 * up as terrain. If that record is playing, the terrain is being written live.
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

    const small = window.innerWidth < 768;
    const total = small ? 38000 : 96000;
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, points(total), gl.STATIC_DRAW);
    for (const i of [0, 1]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
    }
    gl.bindVertexArray(null);
    const grooves = grooveTexture(gl);

    let inks = new Float32Array(COUNT * 3);
    let label = rgb("#d9ed83");
    let glow = 1;
    const unwatch = watchTheme((dark, token) => {
      const set = dark ? DARK_INKS : LIGHT_INKS;
      inks = new Float32Array(set.flatMap((c) => rgb(c)));
      label = dark ? token("--lime") : token("--brand");
      glow = dark ? 1 : 0;
      set.forEach((c, i) => (labels.children[i] as HTMLElement).style.setProperty("--ink", c));
    });

    let width = 0;
    let height = 0;
    let homes: Vec3[] = [];
    let homeSize = HOME_SIZE;
    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      const halfH = 9 / FOCAL;
      const halfW = (halfH * width) / height;
      const tall = width / height < 0.95;
      homes = (tall ? TALL : WIDE).map(([x, y]) => [x * halfW, y * halfH, 0.001] as Vec3);
      homeSize = Math.min(HOME_SIZE, halfW * 0.21);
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

      const gather = clamp01((progress - 0.1) / 0.52);
      const rise = smooth(0.12, 0.52, progress);
      const dive = smooth(0.58, 0.95, progress);
      const relief = smooth(0.6, 0.88, progress);

      // Opening view → above the record → down at groove level.
      const aspect = width / height;
      // Narrow screens pull back until the whole record fits across.
      const back = Math.max(1, 0.95 / aspect);
      const eye: Vec3 = [
        mix(mix(0, 0.6, rise), -0.9, dive) + mx * 0.35,
        mix(mix(0.001, 6.7 * back, rise), aspect < 0.95 ? 1.7 : 1.12, dive) + my * 0.2,
        mix(mix(9, 4.1 * back, rise), 4.25 * (aspect < 0.95 ? 1.35 : 1), dive),
      ];
      const look: Vec3 = [mix(0, 0.35, dive), mix(0, aspect < 0.95 ? 0.75 : 0.62, dive), mix(0, -0.4, dive)];
      const view = viewProjection(eye, look, FOCAL, aspect);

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
      gl.uniform3fv(uniform("uLabel"), label);
      gl.uniform2f(uniform("uPointer"), pointer[0], pointer[1]);
      gl.uniform1f(uniform("uGather"), gather);
      gl.uniform1f(uniform("uRelief"), relief);
      gl.uniform1f(uniform("uAngle"), (((record.angle + progress * 200) % 360) * Math.PI) / 180);
      gl.uniform1f(uniform("uTime"), (now / 1000) % 3600);
      gl.uniform1f(uniform("uSize"), canvas.height * (small ? 0.0135 : 0.0125));
      gl.uniform1f(uniform("uBirth"), birth);
      gl.uniform1f(uniform("uFocus"), mix(9, 3.6, dive));
      gl.uniform1f(uniform("uBeat"), record.beat);
      gl.uniform1f(uniform("uHomeSize"), homeSize);
      gl.uniform1f(uniform("uAspect"), aspect);
      gl.uniform1f(uniform("uAdd"), glow);
      gl.uniform1f(uniform("uMaxPoint"), canvas.height * 0.03);
      gl.drawArrays(gl.POINTS, 0, total);

      const named = birth * (1 - smooth(0.05, 0.16, progress));
      labels.style.opacity = named.toFixed(3);
      if (named > 0)
        homes.forEach((home, i) => {
          const [x, y] = project(view, [home[0], home[1] - homeSize * DROP[i], home[2]]);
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
      release?.();
      io.disconnect();
      ro.disconnect();
      unwatch();
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("webglcontextlost", onLost);
      gl.deleteProgram(program);
      gl.deleteBuffer(buffer);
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
