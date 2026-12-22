"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Pause, Play } from "lucide-react";
import { record } from "../../lib/record";
import { usePlaying } from "./Turntable";

/** The hero's round sticker, which is also the play button for the record. */
export function NeedleSticker() {
  const t = useTranslations("home.record");
  const playing = usePlaying();
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(
    () => record.onFrame(() => ref.current?.style.setProperty("--beat", record.beat.toFixed(3))),
    [],
  );

  return (
    <button
      ref={ref}
      type="button"
      className="hero-sticker"
      data-playing={playing || undefined}
      aria-pressed={playing}
      onPointerEnter={() => void record.prepare()}
      onClick={() => record.toggle()}
    >
      <svg className="hero-sticker-ring" viewBox="0 0 100 100" aria-hidden>
        <defs>
          <path id="sticker-arc" d="M50,50 m-39,0 a39,39 0 1,1 78,0 a39,39 0 1,1 -78,0" />
        </defs>
        <text>
          <textPath href="#sticker-arc" textLength="240" lengthAdjust="spacing">YOUR MUSIC · YOUR WAY · </textPath>
        </text>
      </svg>
      <span className="hero-sticker-face">
        {playing ? <Pause className="size-5" fill="currentColor" strokeWidth={0} aria-hidden /> : <Play className="size-5" fill="currentColor" strokeWidth={0} aria-hidden />}
        {playing ? t("lift") : t("drop")}
      </span>
    </button>
  );
}

/** Once the record is out of sight but still playing, the way to stop it follows along. */
export function NowPlaying() {
  const t = useTranslations("home.record");
  const playing = usePlaying();
  const [away, setAway] = useState(false);
  const bars = useRef<HTMLSpanElement>(null);
  const show = playing && away;

  useEffect(() => {
    const art = document.querySelector(".hero-art");
    if (!art) return;
    const io = new IntersectionObserver(([entry]) => setAway(!entry.isIntersecting), { rootMargin: "-120px 0px 0px" });
    io.observe(art);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!show) return;
    return record.onFrame(() => {
      const el = bars.current;
      if (!el) return;
      const slot = record.liveBands();
      Array.from(el.children).forEach((bar, i) => {
        (bar as HTMLElement).style.transform = `scaleY(${0.14 + 0.86 * slot[2 + i * 6]})`;
      });
    });
  }, [show]);

  return (
    <button type="button" className="now-playing" data-show={show || undefined} inert={!show} onClick={() => record.stop()}>
      <span ref={bars} className="now-playing-bars" aria-hidden><i /><i /><i /><i /></span>
      {t("lift")}
    </button>
  );
}
