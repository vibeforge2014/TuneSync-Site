export type Vec3 = [number, number, number];

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Perspective × look-at, column-major. `focal` is 1 / tan(fovY / 2). */
export function viewProjection(eye: Vec3, target: Vec3, focal: number, aspect: number, near = 0.1, far = 60) {
  const z = unit(sub(eye, target));
  const x = unit(cross([0, 1, 0], z));
  const y = cross(z, x);
  const fx = focal / aspect;
  const a = (far + near) / (near - far);
  const b = (2 * far * near) / (near - far);
  const tx = -dot(x, eye);
  const ty = -dot(y, eye);
  const tz = -dot(z, eye);
  return new Float32Array([
    fx * x[0], focal * y[0], a * z[0], -z[0],
    fx * x[1], focal * y[1], a * z[1], -z[1],
    fx * x[2], focal * y[2], a * z[2], -z[2],
    fx * tx, focal * ty, a * tz + b, -tz,
  ]);
}

/** World point → normalised device coordinates. */
export function project(m: Float32Array, [x, y, z]: Vec3): [number, number] {
  const w = m[3] * x + m[7] * y + m[11] * z + m[15];
  return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w];
}
