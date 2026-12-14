"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { usePathname } from "../../../i18n/routing";
import { rectAnimator, rectIn } from "../../lib/spring";

type Item = { id: string; text: string };

/** Section headings are what the reader scans for; the line they're reading sits about here. */
const READ_LINE = 0.28;

/**
 * "On this page". Collects the article's section headings, follows your
 * reading position with one indicator that slides from section to section,
 * and jumps on click. Wide screens only — narrow ones keep all the width.
 */
export default function DocToc() {
  const t = useTranslations("docsNav");
  const pathname = usePathname();
  const [items, setItems] = useState<Item[]>([]);
  const [active, setActive] = useState(-1);
  const list = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);

  // Re-read the headings whenever the page changes.
  // Effects run after the new page is committed, so its headings are already in the DOM.
  useEffect(() => {
    const heads = Array.from(document.querySelectorAll<HTMLElement>(".prose-doc h2"));
    heads.forEach((h, i) => {
      if (!h.id) h.id = `section-${i + 1}`;
    });
    setItems(heads.map((h) => ({ id: h.id, text: h.textContent ?? "" })));
    setActive(-1);
  }, [pathname]);

  // Scroll-spy: the active section is the last heading above the reading line.
  useEffect(() => {
    if (!items.length) return;
    const heads = items.map((i) => document.getElementById(i.id)).filter(Boolean) as HTMLElement[];
    let frame = 0;
    const measure = () => {
      frame = 0;
      const line = window.innerHeight * READ_LINE;
      let now = -1;
      heads.forEach((h, i) => {
        if (h.getBoundingClientRect().top <= line) now = i;
      });
      const root = document.documentElement;
      if (root.scrollTop + root.clientHeight >= root.scrollHeight - 4) now = heads.length - 1;
      setActive(now);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [items]);

  // One thumb, travelling between entries.
  const anim = useRef<ReturnType<typeof rectAnimator> | null>(null);
  useEffect(() => {
    if (!thumb.current) return;
    const a = rectAnimator(thumb.current, { k: 300, zeta: 0.8 });
    anim.current = a;
    return () => {
      a.destroy();
      anim.current = null;
    };
  }, []);
  useEffect(() => {
    const root = list.current;
    const a = anim.current;
    if (!root || !a) return;
    const link = root.querySelectorAll<HTMLElement>("a")[active];
    if (!link) {
      a.show(false);
      a.reset();
      return;
    }
    const r = rectIn(root, link);
    a.to({ x: 0, y: r.y, w: 2, h: r.h });
    a.show(true);
  }, [active, items]);

  const jump = (e: React.MouseEvent, id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    const top = el.getBoundingClientRect().top + window.scrollY - window.innerHeight * READ_LINE + 8;
    window.scrollTo({ top, behavior: "smooth" });
    history.replaceState(null, "", `#${id}`);
  };

  return (
    <nav className="docs-toc-inner" aria-label={t("onThisPage")} hidden={items.length < 2}>
      <p className="docs-sidebar-label uppercase text-[var(--fg-subtle)]">{t("onThisPage")}</p>
      <div ref={list} className="docs-toc-track">
        <span ref={thumb} className="docs-toc-thumb" aria-hidden />
        <ol className="docs-toc-list">
        {items.map((item, i) => (
          <li key={`${pathname}-${item.id}`} style={{ ["--i" as string]: i }}>
            <a href={`#${item.id}`} aria-current={i === active ? "location" : undefined} onClick={(e) => jump(e, item.id)}>
              {item.text}
            </a>
          </li>
        ))}
        </ol>
      </div>
    </nav>
  );
}
