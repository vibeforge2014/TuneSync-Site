export type Motif = "sun" | "waves" | "rings" | "stripes" | "number" | "dots" | "blocks" | "vinyl";

/**
 * Original, generated sleeve art for the demo albums — no real record covers.
 * Each motif is a 100×100 SVG so it stays sharp at any size the flow scales to.
 */
export default function CoverArt({ motif }: { motif: Motif }) {
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden>
      {ART[motif]}
    </svg>
  );
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

const ART: Record<Motif, React.ReactNode> = {
  sun: (
    <>
      <defs>
        <linearGradient id="art-sun-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b2a22" />
          <stop offset="1" stopColor="#5a3a2a" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill="url(#art-sun-sky)" />
      <circle cx="50" cy="40" r="21" fill="#d9805c" />
      <path d="M0 62 Q22 50 46 60 T100 56 V100 H0Z" fill="#3a4a49" />
      <path d="M0 72 Q30 60 58 71 T100 68 V100 H0Z" fill="#2c3a3b" />
      <path d="M0 84 Q26 76 52 83 T100 80 V100 H0Z" fill="#1f2a2c" />
    </>
  ),
  waves: (
    <>
      <rect width="100" height="100" fill="#123543" />
      {range(11).map((i) => (
        <path
          key={i}
          d={`M-5 ${14 + i * 7.6} Q 12 ${8 + i * 7.6} 25 ${14 + i * 7.6} T 55 ${14 + i * 7.6} T 85 ${14 + i * 7.6} T 115 ${14 + i * 7.6}`}
          fill="none"
          stroke="#8fd3dc"
          strokeWidth="1.3"
          opacity={0.25 + (i % 4) * 0.2}
        />
      ))}
      <circle cx="74" cy="24" r="7" fill="#f3efe6" />
    </>
  ),
  rings: (
    <>
      <rect width="100" height="100" fill="#251f3b" />
      {range(9).map((i) => (
        <circle key={i} cx="34" cy="64" r={6 + i * 8} fill="none" stroke="#b4a6f0" strokeWidth={i === 3 ? 2.4 : 0.9} opacity={1 - i * 0.09} />
      ))}
      <circle cx="34" cy="64" r="4" fill="#f0643c" />
    </>
  ),
  stripes: (
    <>
      <rect width="100" height="100" fill="#d9ed83" />
      <g transform="rotate(-32 50 50)">
        <rect x="-30" y="34" width="160" height="12" fill="#f0643c" />
        <rect x="-30" y="52" width="160" height="5" fill="#191916" />
        <rect x="-30" y="63" width="160" height="12" fill="#f0643c" />
      </g>
      <circle cx="78" cy="20" r="6" fill="#191916" />
    </>
  ),
  number: (
    <>
      <rect width="100" height="100" fill="#efe9dc" />
      <text x="50" y="88" textAnchor="middle" fill="#191916" fontSize="104" fontWeight="800" fontFamily="Helvetica Neue, Arial, sans-serif" letterSpacing="-6">7</text>
      <circle cx="80" cy="18" r="5" fill="#f0643c" />
      <rect x="10" y="14" width="26" height="2" fill="#191916" />
      <rect x="10" y="19" width="16" height="2" fill="#191916" />
    </>
  ),
  dots: (
    <>
      <rect width="100" height="100" fill="#3a3d40" />
      {range(8).flatMap((r) =>
        range(8).map((c) => (
          <circle key={`${r}-${c}`} cx={9 + c * 11.7} cy={9 + r * 11.7} r={1.2 + ((r + c) % 5) * 0.55} fill="#e7e3d6" opacity={0.15 + (r / 8) * 0.75} />
        )),
      )}
    </>
  ),
  blocks: (
    <>
      <rect width="100" height="100" fill="#ebe3cb" />
      <rect y="58" width="100" height="42" fill="#2f5d50" />
      <rect x="0" y="52" width="100" height="6" fill="#c9b98f" />
      <circle cx="68" cy="34" r="14" fill="#f0643c" />
      <rect x="12" y="66" width="34" height="3" fill="#ebe3cb" opacity="0.6" />
      <rect x="12" y="73" width="22" height="3" fill="#ebe3cb" opacity="0.6" />
    </>
  ),
  vinyl: (
    <>
      <defs>
        <radialGradient id="art-vinyl-bg" cx="0.5" cy="0.45" r="0.75">
          <stop offset="0" stopColor="#4a3226" />
          <stop offset="1" stopColor="#24170f" />
        </radialGradient>
      </defs>
      <rect width="100" height="100" fill="url(#art-vinyl-bg)" />
      <circle cx="50" cy="50" r="34" fill="#16100c" />
      {range(6).map((i) => (
        <circle key={i} cx="50" cy="50" r={16 + i * 3} fill="none" stroke="#2c211a" strokeWidth="0.8" />
      ))}
      <circle cx="50" cy="50" r="11" fill="#e8875e" />
      <circle cx="50" cy="50" r="2.4" fill="#16100c" />
    </>
  ),
};
