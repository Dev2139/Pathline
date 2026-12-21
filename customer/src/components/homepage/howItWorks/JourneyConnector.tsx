/**
 * Decorative SVG connectors for the desktop staggered wave journey (xl+)
 * and the mobile/tablet vertical timeline (< xl).
 */
export function DesktopJourneyWaveConnector() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 120"
      fill="none"
      preserveAspectRatio="none"
      className="pointer-events-none absolute top-[6px] left-1/2 z-0 hidden h-[110px] w-full max-w-[1160px] -translate-x-1/2 xl:block"
    >
      <defs>
        <marker
          id="pathline-gold-arrow"
          viewBox="0 0 10 10"
          refX="7"
          refY="5"
          markerWidth="5.5"
          markerHeight="5.5"
          orient="auto-start-reverse"
        >
          <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#D5A442" />
        </marker>
      </defs>

      {/* Subtle dotted wave backdrop behind all 4 step centers:
          Column centers in 4-col grid (~150, 450, 750, 1050);
          Upper steps (1,3) sit near y=24; staggered steps (2,4) sit near y=54. */}
      <path
        d="M 150 24 C 255 18, 345 60, 450 54 C 555 48, 645 18, 750 24 C 855 30, 945 60, 1050 54"
        stroke="#ECD7A3"
        strokeWidth="2"
        strokeDasharray="4 6"
        strokeLinecap="round"
      />

      {/* Segment 1 -> 2 (Downward smooth curve with arrowhead) */}
      <path
        d="M 186 28 C 280 30, 330 54, 412 53"
        stroke="#D5A442"
        strokeWidth="1.75"
        strokeDasharray="4 4"
        strokeLinecap="round"
        markerEnd="url(#pathline-gold-arrow)"
      />

      {/* Segment 2 -> 3 (Upward smooth curve with arrowhead) */}
      <path
        d="M 486 50 C 580 48, 630 24, 712 25"
        stroke="#D5A442"
        strokeWidth="1.75"
        strokeDasharray="4 4"
        strokeLinecap="round"
        markerEnd="url(#pathline-gold-arrow)"
      />

      {/* Segment 3 -> 4 (Downward smooth curve with arrowhead) */}
      <path
        d="M 786 28 C 880 30, 930 54, 1012 53"
        stroke="#D5A442"
        strokeWidth="1.75"
        strokeDasharray="4 4"
        strokeLinecap="round"
        markerEnd="url(#pathline-gold-arrow)"
      />
    </svg>
  );
}

interface MobileVerticalConnectorProps {
  isLast: boolean;
}

export function MobileVerticalConnector({ isLast }: MobileVerticalConnectorProps) {
  if (isLast) return null;

  return (
    <div aria-hidden="true" className="mt-1.5 flex w-full flex-1 justify-center">
      <svg
        viewBox="0 0 24 64"
        fill="none"
        preserveAspectRatio="none"
        className="h-full min-h-[28px] w-6"
      >
        <path
          d="M 12 2 C 16 20, 8 42, 12 58"
          stroke="#D5A442"
          strokeWidth="1.75"
          strokeDasharray="3.5 3.5"
          strokeLinecap="round"
        />
        <path d="M 8.5 54 L 12 61 L 15.5 54" stroke="#D5A442" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
