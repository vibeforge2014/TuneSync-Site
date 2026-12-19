"use client";

import { useMemo, useState } from "react";

export type RankRule = "album" | "status" | "type" | "secondary" | "various";
export type RankRelease = {
  key: string;
  title: string;
  meta: string;
  date: string;
  /** Points this release gets from each rule, as TuneSync's release preference scores it. */
  points: Record<RankRule, number>;
};

/**
 * The releases one recording appears on, ranked the way TuneSync ranks them.
 * Each rule is a switch: turn one off and its points leave every row at
 * once, so the list re-sorts in place and you can see which rule moved what.
 * Equal scores fall back to the earliest release date.
 */
export default function RankFigure({
  releases,
  rules,
  caption,
}: {
  releases: RankRelease[];
  rules: { key: RankRule; label: string }[];
  caption: string;
}) {
  const [on, setOn] = useState<Record<RankRule, boolean>>({ album: true, status: true, type: true, secondary: true, various: true });
  const ranked = useMemo(() => {
    const scored = releases.map((r) => ({
      ...r,
      score: (Object.keys(r.points) as RankRule[]).reduce((s, k) => s + (on[k] ? r.points[k] : 0), 0),
    }));
    const order = [...scored].sort((a, b) => b.score - a.score || a.date.localeCompare(b.date));
    return scored.map((r) => ({ ...r, rank: order.indexOf(r) }));
  }, [releases, on]);

  return (
    <figure className="prose-figure fig fig-rank">
      <div className="fig-rules" role="group" aria-label={caption}>
        {rules.map((r) => (
          <button key={r.key} type="button" className="fig-rule" aria-pressed={on[r.key]} onClick={() => setOn((o) => ({ ...o, [r.key]: !o[r.key] }))}>
            <span className="fig-rule-dot" aria-hidden />
            {r.label}
          </button>
        ))}
      </div>
      <div className="fig-stage">
        <ol className="fig-rank-list" style={{ ["--count" as string]: releases.length }} aria-label={caption}>
          {ranked.map((r) => (
            <li key={r.key} className="fig-rank-row" data-top={r.rank === 0 ? "" : undefined} style={{ ["--rank" as string]: r.rank }} aria-posinset={r.rank + 1} aria-setsize={releases.length}>
              <span className="fig-rank-n">{r.rank + 1}</span>
              <span className="fig-rank-text">
                <span className="fig-rank-title">{r.title}</span>
                <span className="fig-rank-meta">{r.meta} · {r.date.slice(0, 7)}</span>
              </span>
              <span key={r.score} className="fig-rank-score">{r.score > 0 ? `+${r.score}` : r.score}</span>
            </li>
          ))}
        </ol>
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
