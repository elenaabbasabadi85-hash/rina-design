/** Decorative flowing light lines for the host page hero (stepped curves, like the ceiling lines). */
export function HeroLines() {
  const lines = Array.from({ length: 8 }, (_, j) => j);
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 1200 800"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {lines.map((j) => {
        const y = 250 + j * 46;
        const accent = j % 2 === 0;
        return (
          <path
            key={j}
            d={`M -50 ${y} C 300 ${y}, 420 ${y + 120}, 620 ${y + 120} S 900 ${y + 60}, 1250 ${y + 60}`}
            fill="none"
            stroke={accent ? 'var(--rd-accent)' : 'var(--rd-ivory)'}
            strokeOpacity={accent ? 0.95 : 0.35}
            strokeWidth={accent ? 2.4 : 1.2}
            strokeLinecap="round"
            filter={accent ? 'url(#glow)' : undefined}
            className="hero-line"
            style={{ animationDelay: `${j * 90}ms` }}
          />
        );
      })}
    </svg>
  );
}
