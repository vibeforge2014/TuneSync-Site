"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { prefersReducedMotion } from "../../../lib/spring";

/** Kept middle of each chunk and the extra read on each side, as % of the track (edges exaggerated to be visible). */
const KEPT = 30;
const EDGE = 4;
const START = 5;

/**
 * Chunked separation, played out once when it scrolls into view: three
 * chunks are read with a little extra on each side, the unreliable edges
 * are dropped, and the kept middles fall into one continuous track. The
 * pieces that make the result are the same objects you watched being cut.
 */
export default function ChunkDiagram({ labels, caption }: { labels: { chunk: string; kept: string; dropped: string; result: string; replay: string }; caption: string }) {
  const root = useRef<HTMLElement>(null);
  const [stage, setStage] = useState(0); // 0 hidden, 1 read, 2 cut, 3 joined
  const [run, setRun] = useState(0);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (prefersReducedMotion()) {
      setStage(3);
      return;
    }
    let timers: number[] = [];
    const play = () => {
      setStage(1);
      timers = [window.setTimeout(() => setStage(2), 1100), window.setTimeout(() => setStage(3), 1900)];
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          io.disconnect();
          play();
        }
      },
      { threshold: 0.4 },
    );
    if (run === 0) io.observe(el);
    else {
      setStage(0);
      timers.push(window.setTimeout(play, 120));
    }
    return () => {
      io.disconnect();
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [run]);

  return (
    <figure ref={root} className="prose-figure chunks" data-stage={stage}>
      <div className="fig-stage chunks-stage">
        <button type="button" className="chunks-replay" onClick={() => setRun((r) => r + 1)} aria-label={labels.replay}>
          <RotateCcw className="size-3.5" />
        </button>
        <div className="chunks-rows">
          {[0, 1, 2].map((k) => {
            const kept = START + k * KEPT;
            return (
              <div key={k} className="chunks-row" style={{ ["--k" as string]: k }}>
                <span className="chunks-name">{labels.chunk} {k + 1}</span>
                <span className="chunks-edge" style={{ left: `${kept - EDGE}%`, width: `${EDGE}%` }} />
                <span className="chunks-edge" style={{ left: `${kept + KEPT}%`, width: `${EDGE}%` }} />
                <span className="chunks-kept" style={{ left: `${kept}%`, width: `${KEPT}%` }} />
              </div>
            );
          })}
          <div className="chunks-row chunks-result">
            <span className="chunks-name">{labels.result}</span>
            <span className="chunks-slot" style={{ left: `${START}%`, width: `${KEPT * 3}%` }} />
          </div>
        </div>
        <div className="chunks-legend" aria-hidden>
          <span><i className="is-kept" />{labels.kept}</span>
          <span><i className="is-edge" />{labels.dropped}</span>
        </div>
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
