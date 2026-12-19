"use client";

import { Fragment, useEffect, useRef, type ReactNode } from "react";
import { prefersReducedMotion } from "../../../lib/spring";

export type FlowKind = "input" | "step" | "model" | "guard" | "output";
export type FlowNode = { title: string; detail?: ReactNode; kind?: FlowKind; note?: string };
/** A row is one node, or lanes that run side by side and merge into the next row. */
export type FlowRow = FlowNode | { lanes: FlowNode[][] };

const isLanes = (r: FlowRow): r is { lanes: FlowNode[][] } => "lanes" in r;

/**
 * An architecture diagram that reads top to bottom. When it scrolls into
 * view it assembles in data order — each stage, then the arrow out of it —
 * so the direction of flow is the first thing you see. Splits fan out to
 * lanes and lanes merge back into a single stage.
 */
export default function FlowDiagram({ rows, caption, label }: { rows: FlowRow[]; caption: string; label: string }) {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (prefersReducedMotion()) {
      el.setAttribute("data-in", "");
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          el.setAttribute("data-in", "");
          io.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Order every node and connector in reading order, for the entrance stagger.
  let order = 0;
  const node = (n: FlowNode, key: string) => (
    <div key={key} className="flow-node" data-kind={n.kind ?? "step"} style={{ ["--o" as string]: order++ }}>
      <span className="flow-title">{n.title}</span>
      {n.detail && <span className="flow-detail">{n.detail}</span>}
      {n.note && <span className="flow-note">{n.note}</span>}
    </div>
  );
  const link = (key: string, extra?: string) => <span key={key} className={`flow-link ${extra ?? ""}`} style={{ ["--o" as string]: order++ }} aria-hidden />;

  return (
    <figure ref={root} className="prose-figure flow" aria-label={label}>
      <div className="flow-stage">
        {rows.map((row, i) => {
          const prev = rows[i - 1];
          const lanesHere = isLanes(row) ? row.lanes.length : 0;
          return (
            <Fragment key={i}>
              {i > 0 &&
                (isLanes(row) ? (
                  <span className="flow-fork" style={{ ["--o" as string]: order++, ["--n" as string]: lanesHere }} aria-hidden>
                    {row.lanes.map((_, k) => <i key={k} style={{ ["--k" as string]: k }} />)}
                  </span>
                ) : prev && isLanes(prev) ? (
                  <span className="flow-join" style={{ ["--o" as string]: order++, ["--n" as string]: prev.lanes.length }} aria-hidden>
                    {prev.lanes.map((_, k) => <i key={k} style={{ ["--k" as string]: k }} />)}
                  </span>
                ) : (
                  link(`l${i}`)
                ))}
              {isLanes(row) ? (
                <div className="flow-lanes" style={{ ["--n" as string]: row.lanes.length }}>
                  {row.lanes.map((lane, k) => (
                    <div key={k} className="flow-lane">
                      {lane.map((n, j) => (
                        <Fragment key={j}>
                          {j > 0 && link(`l${i}-${k}-${j}`)}
                          {node(n, `n${i}-${k}-${j}`)}
                        </Fragment>
                      ))}
                      <span className="flow-tail" aria-hidden />
                    </div>
                  ))}
                </div>
              ) : (
                node(row, `n${i}`)
              )}
            </Fragment>
          );
        })}
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
