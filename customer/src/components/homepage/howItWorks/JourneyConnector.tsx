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
      className="pointer-events-none absolute top-[6px] left-0 z-0 hidden h-[110px] w-full xl:block"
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

      {/* Subtle dotted wave backdrop behind all 6 step centers:
          Column centers in 6-col grid (~100, 300, 500, 700, 900, 1100);
          Upper steps (1,3,5) sit near y=24; staggered steps (2,4,6) sit near y=54. */}
      <path
        d="M 100 24 C 165 18, 235 60, 300 54 C 365 48, 435 18, 500 24 C 565 30, 635 60, 700 54 C 765 48, 835 18, 900 24 C 965 30, 1035 60, 1100 54"
        stroke="#ECD7A3"
        strokeWidth="2"
        strokeDasharray="4 6"
        strokeLinecap="round"
      />

      {/* Segment 1 -> 2 (Downward smooth curve with arrowhead) */}
      <path
        d="M 132 28 C 185 30, 215 54, 266 53"
        stroke="#D5A442"
        strokeWidth="1.75"
        strokeDasharray="4 4"
        strokeLinecap="round"
        markerEnd="url(#pathline-gold-arrow)"
      />

      {/* Segment 2 -> 3 (Upward smooth curve with arrowhead) */}
      <path
        d="M 332 50 C 385 48, 415 24, 466 25"
        stroke="#D5A442"
        strokeWidth="1.75"
        strokeDasharray="4 4"
        strokeLinecap="round"
        markerEnd="url(#pathline-gold-arrow)"
      />

      {/* Segment 3 -> 4 (Downward smooth curve with arrowhead) */}
      <path
        d="M 532 28 C 585 30, 615 54, 666 53"
        stroke="#D5A442"
        strokeWidth="1.75"
        strokeDasharray="4 4"
        strokeLinecap="round"
        markerEnd="url(#pathline-gold-arrow)"
      />

      {/* Segment 4 -> 5 (Upward smooth curve with arrowhead) */}
      <path
        d="M 732 50 C 785 48, 815 24, 866 25"
        stroke="#D5A442"
        strokeWidth="1.75"
        strokeDasharray="4 4"
        strokeLinecap="round"
        markerEnd="url(#pathline-gold-arrow)"
      />

      {/* Segment 5 -> 6 (Downward smooth curve with arrowhead) */}
      <path
        d="M 932 28 C 985 30, 1015 54, 1066 53"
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
