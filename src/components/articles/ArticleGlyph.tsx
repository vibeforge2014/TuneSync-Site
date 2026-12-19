/**
 * A small drawing that names each article's idea. On the list it moves only
 * when its card is hovered or focused — the card answers the pointer.
 */
export default function ArticleGlyph({ slug }: { slug: string }) {
  if (slug === "metadata-scraping") {
    // Three releases; the original rises to the top.
    return (
      <svg viewBox="0 0 120 120" className="glyph glyph-rank">
        <rect className="glyph-row r1" x="14" y="22" width="92" height="20" rx="6" />
        <rect className="glyph-row r2" x="14" y="50" width="92" height="20" rx="6" />
        <rect className="glyph-row r3 is-win" x="14" y="78" width="92" height="20" rx="6" />
      </svg>
    );
  }
  if (slug === "vocal-separation") {
    // One waveform comes apart into two.
    return (
      <svg viewBox="0 0 120 120" className="glyph glyph-split">
        {Array.from({ length: 14 }, (_, i) => {
          const h = [10, 18, 26, 14, 30, 22, 12, 28, 20, 34, 16, 24, 12, 18][i];
          return (
            <g key={i}>
              <rect className="glyph-bar is-vocal" x={14 + i * 6.8} y={60 - h / 2} width="4" height={h} rx="2" />
              <rect className="glyph-bar is-backing" x={14 + i * 6.8} y={60 - h / 3} width="4" height={(h * 2) / 3} rx="2" />
            </g>
          );
        })}
      </svg>
    );
  }
  // Words gaining their time marks.
  return (
    <svg viewBox="0 0 120 120" className="glyph glyph-words">
      {[30, 54, 78].map((y, l) =>
        [0, 1, 2, 3].map((w) => (
          <rect key={`${l}-${w}`} className="glyph-word" style={{ ["--d" as string]: l * 4 + w }} x={14 + w * 24} y={y} width="19" height="10" rx="3" />
        )),
      )}
    </svg>
  );
}
