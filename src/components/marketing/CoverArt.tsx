import { asset } from "@/lib/assets";
import type { Cover } from "./albums";

/** A demo album's sleeve: a square crop of a public-domain painting (see IMAGES.md). */
export default function CoverArt({ cover, className }: { cover: Cover; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={asset(`/covers/${cover}.webp`)} alt="" width={800} height={800} loading="lazy" decoding="async" draggable={false} className={className} />;
}
