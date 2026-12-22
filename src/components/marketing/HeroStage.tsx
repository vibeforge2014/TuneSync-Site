"use client";

import { useEffect, useRef } from "react";
import { createProgram, grooveTexture, watchTheme, type RGB } from "../../lib/gl";
import { NEEDLE_DEG, record } from "../../lib/record";
import { prefersReducedMotion } from "../../lib/spring";

const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(p, 0.0, 1.0);
}`;

/** All lengths are CSS pixels, y down, so the shader and the DOM share one ruler. */
const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform float uDpr, uTime, uAngle, uNeedle, uPlay, uBeat, uFade, uRadius, uPointerOn;
uniform vec2 uCenter, uPointer;
uniform vec4 uRipples;
uniform vec3 uBrand, uLime;
uniform sampler2D uGrooves;
out vec4 color;

const float TAU = 6.2831853;
const vec3 INK = vec3(0.106, 0.106, 0.094);

/* Height of the cloth the grid is printed on. */
float cloth(vec2 p) {
  float h = sin(p.x * 0.011 + uTime * 0.5) * sin(p.y * 0.009 - uTime * 0.37) * 3.0;
  vec2 q = p - uPointer;
  h += uPointerOn * 26.0 * exp(-dot(q, q) / 15000.0);
  float d = length(p - uCenter);
  for (int i = 0; i < 4; i++) {
    float age = uRipples[i];
    if (age > 2.2) continue;
    float front = d - uRadius * 0.9 - age * 520.0;
    h += 20.0 * exp(-age * 2.1) * exp(-front * front / 3600.0);
  }
  return h;
}

float grid(vec2 p) {
  vec2 q = abs(fract(p / 64.0 - 0.5) - 0.5) * 64.0;
  vec2 w = max(fwidth(p), 0.5);
  vec2 line = 1.0 - smoothstep(vec2(0.0), w * 1.1, q - 0.35);
  return max(line.x, line.y);
}

/* Light on a groove: bright where the half vector is square to the direction of travel. */
float streak(vec2 tangent, vec3 light, float tilt, vec2 radial, float power) {
  vec3 h = normalize(light + vec3(0.0, 0.0, 1.0));
  vec3 t = vec3(tangent, 0.0);
  float along = dot(t, h);
  vec3 n = normalize(vec3(radial * tilt, 1.0));
  return pow(max(0.0, 1.0 - along * along), power) * pow(max(0.0, dot(n, h)), 6.0);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr;

  /* Room */
  float e = 1.5;
  float h = cloth(p);
  vec2 slope = vec2(cloth(p + vec2(e, 0.0)) - h, cloth(p + vec2(0.0, e)) - h) / e;
  vec3 c = uBrand;
  c = mix(c, INK, grid(p - slope * 26.0) * 0.13);
  float shade = dot(slope, vec2(-0.7, -0.7));
  c *= 1.0 + shade * 0.42;

  vec2 v = (p - uCenter) / uRadius;
  float r = length(v);
  float under = length((p - uCenter - vec2(-6.0, 26.0)) / uRadius);
  c *= 1.0 - 0.36 * uFade * smoothstep(1.24, 0.86, under);

  /* Record */
  float px = 1.0 / uRadius;
  float disc = (1.0 - smoothstep(1.0 - px, 1.0, r)) * uFade;
  if (disc > 0.0) {
    float theta = atan(v.y, v.x);
    vec2 radial = v / max(r, 1e-4);
    vec2 tangent = vec2(-radial.y, radial.x);
    float turn = (theta - uAngle) / TAU;
    float band = clamp((0.965 - r) / 0.54, 0.0, 1.0);
    float cut = textureGrad(uGrooves, vec2(turn, band), vec2(0.0), vec2(0.0)).r;
    float inGrooves = smoothstep(0.415, 0.43, r) * (1.0 - smoothstep(0.96, 0.972, r));

    /* Run-out gaps between tracks. */
    float gap = 0.0;
    for (int i = 1; i < 5; i++) gap = max(gap, 1.0 - smoothstep(0.003, 0.0055, abs(r - 0.43 - float(i) * 0.107)));

    float pitch = r * uRadius / 3.3;
    float phase = (pitch + cut * 0.55 * sin(turn * TAU * 220.0)) * TAU;
    float detail = 1.0 - smoothstep(0.25, 0.6, 1.0 / (3.3 * uDpr));
    float tilt = cos(phase) * 0.5 * inGrooves * (1.0 - gap) * detail;

    vec2 toPointer = (uPointer - uCenter) / uRadius;
    vec3 key = normalize(vec3(-0.55, -0.85, 0.75));
    vec3 hand = normalize(vec3(toPointer * 0.9, 0.55));
    float s1 = streak(tangent, key, tilt, radial, 46.0);
    float s2 = streak(tangent, hand, tilt, radial, 60.0) * uPointerOn;

    vec3 vinyl = vec3(0.066, 0.064, 0.058) + (0.5 + 0.5 * cos(phase)) * 0.026 * inGrooves * detail;
    vinyl += vec3(1.0, 0.95, 0.88) * (s1 * 0.34 + s2 * 0.34);
    /* Grooves split light, faintly, like the back of a CD. */
    vec3 split = 0.5 + 0.5 * cos(TAU * (r * 2.4 + dot(tangent, toPointer) * 0.5 + vec3(0.0, 0.33, 0.67)));
    vinyl += split * (s1 * 0.07 + s2 * 0.16) * inGrooves;

    /* What the needle has just written glows, then cools over one revolution. */
    float age = fract((theta - uNeedle) / TAU);
    float heat = mix(0.06, 0.3 + 2.3 * pow(1.0 - age, 1.8), uPlay);
    vec3 ember = mix(uBrand * 1.15, uLime, smoothstep(0.25, 0.9, band));
    vinyl += ember * pow(cut, 1.25) * heat * inGrooves * (1.0 - gap) * (0.72 + 0.28 * cos(phase));
    vinyl *= 1.0 - gap * 0.4;

    float rim = smoothstep(0.975, 0.985, r) * (1.0 - smoothstep(0.99, 1.0, r));
    vinyl += rim * (0.05 + 0.3 * pow(max(0.0, dot(radial, normalize(vec2(-0.55, -0.85)))), 3.0));
    c = mix(c, vinyl, disc);
  }

  /* A breath of grain keeps the big flat colour from banding. */
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.014;
  color = vec4(c, 1.0);
}`;

/**
 * Paints the hero's room and its record. The DOM disc stays on top as the thing
 * you grab; this canvas reads its box each frame, so parallax and entrance
 * motion need no second copy of the layout. Without WebGL2 the CSS disc shows.
 */
export default function HeroStage() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.closest<HTMLElement>(".hero-art");
    const disc = host?.querySelector<HTMLElement>(".hero-disc");
    if (!canvas || !host || !disc) return;
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!gl) return;
    const built = createProgram(gl, VERTEX, FRAGMENT);
    if (!built) return;
    const { program, uniform } = built;
    const grooves = grooveTexture(gl);
    const vao = gl.createVertexArray();
    const reduced = prefersReducedMotion();
    const born = performance.now();

    let brand: RGB = [0.94, 0.39, 0.24];
    let lime: RGB = [0.85, 0.93, 0.51];
    const unwatch = watchTheme((_, token) => {
      brand = token("--brand");
      lime = token("--lime");
      if (reduced) requestAnimationFrame((now) => draw(now, 16));
    });

    let width = 0;
    let height = 0;
    let dpr = 1;
    const resize = () => {
      width = host.clientWidth;
      height = host.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };

    let px = 0;
    let py = 0;
    let tx = 0;
    let ty = 0;
    let on = 0;
    let onTarget = 0;

    const draw = (now: number, dt: number) => {
      if (gl.isContextLost() || !width) return;
      const ease = 1 - Math.exp(-dt / 90);
      px += (tx - px) * ease;
      py += (ty - py) * ease;
      on += (onTarget - on) * (1 - Math.exp(-dt / 220));

      // The entrance scales the panel, so measure the disc against it, not the window.
      const a = canvas.getBoundingClientRect();
      const b = disc.getBoundingClientRect();
      const k = width / (a.width || 1);
      const ages = record.ripples.map((t) => (reduced ? 99 : (now - t) / 1000));

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.activeTexture(gl.TEXTURE0);
      grooves.sync();
      gl.uniform2f(uniform("uSize"), width, height);
      gl.uniform1f(uniform("uDpr"), dpr);
      gl.uniform1f(uniform("uTime"), reduced ? 0 : (now - born) / 1000);
      gl.uniform2f(uniform("uCenter"), (b.left + b.width / 2 - a.left) * k, (b.top + b.height / 2 - a.top) * k);
      gl.uniform1f(uniform("uRadius"), (b.width / 2) * k);
      gl.uniform1f(uniform("uAngle"), ((record.angle % 360) * Math.PI) / 180);
      gl.uniform1f(uniform("uNeedle"), (NEEDLE_DEG * Math.PI) / 180);
      gl.uniform1f(uniform("uPlay"), record.presence);
      gl.uniform1f(uniform("uFade"), reduced ? 1 : Math.min(1, Math.max(0, (now - born - 100) / 700)));
      gl.uniform2f(uniform("uPointer"), px, py);
      gl.uniform1f(uniform("uPointerOn"), on);
      gl.uniform4f(uniform("uRipples"), ages[0], ages[1], ages[2], ages[3]);
      gl.uniform3fv(uniform("uBrand"), brand);
      gl.uniform3fv(uniform("uLime"), lime);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const r = canvas.getBoundingClientRect();
      tx = e.clientX - r.left;
      ty = e.clientY - r.top;
      if (!onTarget && on < 0.02) {
        px = tx;
        py = ty;
      }
      onTarget = 1;
    };
    const onLeave = () => {
      onTarget = 0;
    };
    const onLost = (e: Event) => {
      e.preventDefault();
      delete host.dataset.gl;
    };

    resize();
    host.dataset.gl = "";
    const ro = new ResizeObserver(() => {
      resize();
      draw(performance.now(), 16);
    });
    ro.observe(host);
    let release: (() => void) | null = null;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) release ??= record.onFrame(draw);
      else {
        release?.();
        release = null;
      }
    });
    io.observe(host);
    host.addEventListener("pointermove", onMove, { passive: true });
    host.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("webglcontextlost", onLost);

    return () => {
      release?.();
      io.disconnect();
      ro.disconnect();
      unwatch();
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("webglcontextlost", onLost);
      delete host.dataset.gl;
      gl.deleteProgram(program);
      gl.deleteTexture(grooves.texture);
      gl.deleteVertexArray(vao);
    };
  }, []);

  return <canvas ref={ref} className="hero-stage" aria-hidden />;
}
