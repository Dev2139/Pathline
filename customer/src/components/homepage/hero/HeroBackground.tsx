export function HeroBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Warm cream base with subtle radial glow behind central laboratory stage */}
      <div className="absolute inset-0 bg-[#FBF7EE]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_52%_42%,#FFF1B8_0%,rgba(255,241,184,0.45)_34%,rgba(251,247,238,0)_68%)]" />

      {/* Full-width sweeping golden arcs, thin white curved accent & continuous bottom waves */}
      <svg
        viewBox="0 0 1440 520"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="heroSoftSweep" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FBF7EE" stopOpacity="0" />
            <stop offset="35%" stopColor="#FFF1B8" stopOpacity="0.95" />
            <stop offset="72%" stopColor="#FFE58A" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#FBF7EE" stopOpacity="0.2" />
          </linearGradient>

          <linearGradient id="heroGoldenArc" x1="15%" y1="0%" x2="90%" y2="100%">
            <stop offset="0%" stopColor="#FFF1B8" stopOpacity="0.7" />
            <stop offset="55%" stopColor="#FFE58A" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#FDEC00" stopOpacity="0.18" />
          </linearGradient>

          <linearGradient id="heroWaveBack" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFE58A" stopOpacity="0.9" />
            <stop offset="45%" stopColor="#FDEC00" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#FDEC00" stopOpacity="0.95" />
          </linearGradient>

          <linearGradient id="heroWaveFront" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FDEC00" />
            <stop offset="55%" stopColor="#FDEC00" />
            <stop offset="100%" stopColor="#FDEC00" />
          </linearGradient>
        </defs>

        {/* Large sweeping soft-yellow curve behind the central photograph */}
        <path
          d="M 410 -40 C 560 40 760 22 980 84 C 1170 138 1310 250 1440 285 L 1440 520 L 290 520 C 310 300 330 110 410 -40 Z"
          fill="url(#heroSoftSweep)"
        />

        {/* Secondary layered golden arc */}
        <path
          d="M 490 520 C 495 255 685 75 975 48 C 1165 30 1335 72 1440 132 L 1440 520 Z"
          fill="url(#heroGoldenArc)"
        />

        {/* Soft ambient upper-right cream wash so QA text remains razor sharp */}
        <path
          d="M 960 0 L 1440 0 L 1440 445 C 1285 450 1135 420 1030 315 C 940 225 915 100 960 0 Z"
          fill="#FBF7EE"
          fillOpacity="0.58"
        />

        {/* Thin white curved accent line sweeping gracefully behind photo & edge */}
        <path
          d="M -20 420 C 260 365 445 160 695 82 C 925 10 1190 36 1460 155"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeOpacity="0.88"
        />

        {/* Flowing bottom yellow wave 1 (back layer, continuous 0 -> 1440) */}
        <path
          d="M 0 478 C 240 430 470 492 735 462 C 985 434 1215 398 1440 436 L 1440 520 L 0 520 Z"
          fill="url(#heroWaveBack)"
        />

        {/* Flowing bottom yellow wave 2 (front layer, continuous 0 -> 1440) */}
        <path
          d="M 0 496 C 280 518 525 464 815 478 C 1070 490 1265 435 1440 456 L 1440 520 L 0 520 Z"
          fill="url(#heroWaveFront)"
        />
      </svg>
    </div>
  );
}
