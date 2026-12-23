import { asset, coverSrcSet } from "@/lib/assets";
import type { Cover } from "./albums";

/** A demo album's sleeve: a square crop of a public-domain painting (see IMAGES.md). */
export default function CoverArt({ cover, sizes, className }: { cover: Cover; /** How wide it is shown, for picking the file. */ sizes: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={asset(`/covers/${cover}.webp`)} srcSet={coverSrcSet(cover)} sizes={sizes} alt="" width={800} height={800} loading="lazy" decoding="async" draggable={false} className={className} />;
}
