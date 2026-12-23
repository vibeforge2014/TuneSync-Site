"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { Link } from "../../../i18n/routing";
import { prefersReducedMotion } from "../../lib/spring";

type Props = { kicker: string; more: string; labels: string[]; children: ReactNode };

/**
 * The feature rows below desktop width. Tablets show them stacked; on phones the
 * same rows become cards in one native scroll-snap row, so six features take one
 * screen instead of ten. The bar under it says where you are and jumps on tap.
 */
export default function StoryCarousel({ kicker, more, labels, children }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 0) return;
      // The last card can't reach the left edge, so the position runs over the whole travel.
      setActive(Math.round((el.scrollLeft / max) * (el.children.length - 1)));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", onScroll);
    };
  }, []);

  const go = (i: number) => {
    const el = track.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    el.scrollTo({ left: (max * i) / (el.children.length - 1), behavior: prefersReducedMotion() ? "auto" : "smooth" });
  };

  return (
    <div className="story-fallback">
      <div className="container-page story-swipe-head">
        <span className="section-kicker">{kicker}</span>
        <Link href="/features" className="text-link">
          {more}
          <ArrowUpRight className="size-4" />
        </Link>
      </div>
      <div ref={track} className="story-track" role="group" aria-label={kicker}>
        {children}
      </div>
      <div className="container-page story-dots">
        {labels.map((label, i) => (
          <button key={label} type="button" aria-label={label} aria-current={i === active ? "true" : undefined} onClick={() => go(i)} />
        ))}
      </div>
    </div>
  );
}
