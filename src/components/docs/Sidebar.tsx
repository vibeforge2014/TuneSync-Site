"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "../../../i18n/routing";
import { DOC_NAV, docPath } from "./nav";
import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { rectAnimator, rectIn } from "../../lib/spring";

/**
 * The docs sidebar. One brand bar marks the current page and travels to the
 * next page when you navigate — the same object moving, so you see where you
 * went from. A soft highlight follows the pointer from item to item instead of
 * each row lighting up on its own.
 */
export default function Sidebar() {
  const t = useTranslations("docsNav");
  const tGroups = useTranslations("docsNavGroups");
  const pathname = docPath(usePathname());
  const nav = useRef<HTMLElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const ghost = useRef<HTMLSpanElement>(null);
  const anim = useRef<{ bar: ReturnType<typeof rectAnimator>; ghost: ReturnType<typeof rectAnimator> } | null>(null);

  useEffect(() => {
    const root = nav.current;
    if (!root || !bar.current || !ghost.current) return;
    const a = { bar: rectAnimator(bar.current, { k: 260, zeta: 0.78 }), ghost: rectAnimator(ghost.current, { k: 520, zeta: 0.86 }) };
    anim.current = a;

    let hovered: HTMLElement | null = null;
    const placeBar = (instant: boolean) => {
      const link = root.querySelector<HTMLElement>('a[aria-current="page"]');
      if (!link || !link.offsetHeight) {
        a.bar.show(false);
        return;
      }
      const r = rectIn(root, link);
      const rail = rectIn(root, link.closest("ul")!);
      a.bar.to({ x: rail.x - 1, y: r.y, w: 2, h: r.h }, instant);
      a.bar.show(true);
    };
    const placeGhost = (link: HTMLElement) => {
      if (!a.ghost.visible) a.ghost.reset();
      a.ghost.to(rectIn(root, link));
      a.ghost.show(true);
    };
    const onOver = (e: PointerEvent) => {
      const link = (e.target as Element).closest<HTMLElement>("a[data-doc-link]");
      if (!link || link === hovered) return;
      hovered = link;
      placeGhost(link);
    };
    const onLeave = () => {
      hovered = null;
      a.ghost.show(false);
    };
    const onFocus = (e: FocusEvent) => {
      const link = (e.target as Element).closest<HTMLElement>("a[data-doc-link]");
      if (link?.matches(":focus-visible")) placeGhost(link);
    };
    // The mobile copy lives in a collapsing panel: re-place when it gets a size.
    const ro = new ResizeObserver(() => placeBar(true));

    placeBar(true);
    ro.observe(root);
    root.addEventListener("pointerover", onOver);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("focusin", onFocus);
    root.addEventListener("focusout", onLeave);
    return () => {
      ro.disconnect();
      a.bar.destroy();
      a.ghost.destroy();
      anim.current = null;
      root.removeEventListener("pointerover", onOver);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("focusin", onFocus);
      root.removeEventListener("focusout", onLeave);
    };
  }, []);

  // On navigation the bar travels; everything else stays put.
  useEffect(() => {
    const root = nav.current;
    const a = anim.current;
    if (!root || !a) return;
    const link = root.querySelector<HTMLElement>('a[aria-current="page"]');
    if (!link || !link.offsetHeight) return;
    const r = rectIn(root, link);
    const rail = rectIn(root, link.closest("ul")!);
    a.bar.to({ x: rail.x - 1, y: r.y, w: 2, h: r.h });
    a.bar.show(true);
  }, [pathname]);

  return (
    <nav ref={nav} className="docs-nav space-y-7">
      <span ref={ghost} className="docs-nav-ghost" aria-hidden />
      <span ref={bar} className="docs-nav-bar" aria-hidden />
      {DOC_NAV.map((group) => (
        <div key={group.groupKey}>
          <p className="docs-sidebar-label px-3 uppercase text-[var(--fg-subtle)]">
            {tGroups(group.groupKey)}
          </p>
          <ul className="mt-2 space-y-0.5 border-l" style={{ borderColor: "var(--border)" }}>
            {group.items.map((item) => {
              const active = pathname === item.href;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    data-doc-link
                    aria-current={active ? "page" : undefined}
                    className={`docs-nav-link relative block px-3 py-1.5 text-sm ${
                      active ? "font-medium text-[var(--fg)]" : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
                    }`}
                  >
                    {t(item.labelKey.replace("docsNav.", ""))}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function MobileSidebar() {
  const [open, setOpen] = useState(false);
  const pathname = docPath(usePathname());
  const tNav = useTranslations("docsNav");
  const activeItem = DOC_NAV.flatMap((g) => g.items).find((i) => i.href === pathname);
  const label = activeItem ? tNav(activeItem.labelKey.replace("docsNav.", "")) : tNav("intro");

  // Picking a page closes the panel.
  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex w-full items-center justify-between rounded-lg border px-4 py-2.5 text-sm font-medium"
        style={{ borderColor: "var(--border)", background: "var(--bg-elevated)" }}
      >
        <span key={label} className="docs-mobile-label">{label}</span>
        <ChevronDown className={`size-4 transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>
      <div className={`docs-mobile-panel ${open ? "is-open" : ""}`} aria-hidden={!open} inert={!open}>
        <div>
          <div className="mt-2 rounded-[var(--radius)] border p-4" style={{ borderColor: "var(--border)", background: "var(--bg-elevated)" }}>
            <Sidebar />
          </div>
        </div>
      </div>
    </div>
  );
}
