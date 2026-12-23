/**
 * Prefix a public asset path with the configured base path, so screenshots
 * and other static assets resolve correctly under a sub-path deployment such
 * as GitHub Pages (https://<user>.github.io/TuneSync/).
 *
 * Set `NEXT_PUBLIC_BASE_PATH` (e.g. "/TuneSync") at build time. Empty/undefined
 * means the site is served from the root.
 */
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function asset(path: string): string {
  if (!BASE_PATH) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${BASE_PATH}${normalized}`;
}

/**
 * Small copies made by scripts/image-variants.sh, offered next to the originals
 * so that a phone never downloads a full-size image to show it at 200 px.
 */
export function shotSrcSet(screenshot: string): string {
  const small = screenshot.replace(/([^/]+)$/, "720/$1");
  return `${asset(`/screenshots/${small}`)} 720w, ${asset(`/screenshots/${screenshot}`)} 1206w`;
}

export function coverSrcSet(cover: string): string {
  return `${asset(`/covers/480/${cover}.webp`)} 480w, ${asset(`/covers/${cover}.webp`)} 800w`;
}
