import { BANDS, SLOTS, record } from "./record";

/** Compile and link, or null — callers fall back to their CSS version. */
export function createProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      console.warn(gl.getShaderInfoLog(shader));
      return null;
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;

  const cache = new Map<string, WebGLUniformLocation | null>();
  const uniform = (name: string) => {
    if (!cache.has(name)) cache.set(name, gl.getUniformLocation(program, name));
    return cache.get(name)!;
  };
  return { program, uniform };
}

/** The record's groove map as a texture; `sync` uploads only when the needle has written. */
export function grooveTexture(gl: WebGL2RenderingContext) {
  const texture = gl.createTexture();
  let seen = 0;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, SLOTS, BANDS);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return {
    texture,
    sync() {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      if (seen === record.pressing) return;
      seen = record.pressing;
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SLOTS, BANDS, gl.RED, gl.UNSIGNED_BYTE, record.grooves);
    },
  };
}

export type RGB = [number, number, number];

/** Any CSS colour → 0–1 sRGB components, resolved by the browser itself. */
export function rgb(css: string): RGB {
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = css;
  ctx.fillRect(0, 0, 1, 1);
  const d = ctx.getImageData(0, 0, 1, 1).data;
  return [d[0] / 255, d[1] / 255, d[2] / 255];
}

/** Calls back with the current theme now and on every light/dark switch. */
export function watchTheme(onTheme: (dark: boolean, token: (name: string) => RGB) => void) {
  const root = document.documentElement;
  const read = () => {
    const style = getComputedStyle(root);
    onTheme(root.classList.contains("dark"), (name) => rgb(style.getPropertyValue(name).trim()));
  };
  read();
  const observer = new MutationObserver(read);
  observer.observe(root, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}
