"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { usePathname } from "../../../i18n/routing";
import { DOC_NAV_FLAT, docPath } from "./nav";
import { prefersReducedMotion } from "../../lib/spring";

const indexOf = (path: string) => DOC_NAV_FLAT.findIndex((i) => i.href === path);

/**
 * Pages in the manual sit side by side, in sidebar order. Going to a later
 * page brings it in from the right, an earlier one from the left, so the
 * motion says which way through the manual you just moved.
 */
export default function DocsTransition({ children }: { children: ReactNode }) {
  const pathname = docPath(usePathname());
  const prev = useRef(pathname);
  const ref = useRef<HTMLDivElement>(null);

  // Layout effect: the new page must not paint once in its final place before it slides.
  useLayoutEffect(() => {
    const el = ref.current;
    const from = prev.current;
    prev.current = pathname;
    if (!el || from === pathname || prefersReducedMotion()) return;
    const a = indexOf(from);
    const b = indexOf(pathname);
    el.style.setProperty("--doc-dir", `${b >= a ? 1 : -1}`);
    el.classList.remove("doc-enter");
    void el.offsetWidth; // restart the animation
    el.classList.add("doc-enter");
    const done = () => el.classList.remove("doc-enter");
    el.addEventListener("animationend", done, { once: true });
    return () => el.removeEventListener("animationend", done);
  }, [pathname]);

  return (
    <div ref={ref} className="min-w-0">
      {children}
    </div>
  );
}
