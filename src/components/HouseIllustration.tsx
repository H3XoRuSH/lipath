import type { HouseSpec, WallColor } from '../engine/catalog';

interface HouseIllustrationProps {
  house: HouseSpec;
  className?: string;
}

const WALL_PALETTE: Record<
  WallColor,
  { main: string; shade: string; highlight: string; trim: string }
> = {
  Red: {
    main: 'var(--wall-red)',
    shade: 'var(--wall-red-shade)',
    highlight: 'var(--wall-red-hi)',
    trim: 'var(--wall-red-trim)',
  },
  Blue: {
    main: 'var(--wall-blue)',
    shade: 'var(--wall-blue-shade)',
    highlight: 'var(--wall-blue-hi)',
    trim: 'var(--wall-blue-trim)',
  },
  Gold: {
    main: 'var(--wall-gold)',
    shade: 'var(--wall-gold-shade)',
    highlight: 'var(--wall-gold-hi)',
    trim: 'var(--wall-gold-trim)',
  },
};

/**
 * Parametric miniature house illustration with three independent visual zones:
 * - Top silhouette: Roof (Pitched | Flat | Dome)
 * - Main facade fill: Wall (Red | Blue | Gold)
 * - Center facade: Window (Round | Twin | Wide)
 */
export function HouseIllustration({ house, className }: HouseIllustrationProps) {
  const wall = WALL_PALETTE[house.wall];

  return (
    <svg
      viewBox="0 0 100 96"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {/* Ground plinth shadow */}
      <ellipse cx="50" cy="87" rx="34" ry="4.5" fill="rgba(37, 58, 66, 0.14)" />

      {/* Main Wall Body */}
      <g>
        <rect
          x="19"
          y="40"
          width="62"
          height="45"
          rx="4"
          fill={wall.main}
        />
        {/* Subtle left daylight edge & right side depth */}
        <rect
          x="19"
          y="40"
          width="7"
          height="45"
          rx="3"
          fill={wall.highlight}
          opacity="0.32"
        />
        <rect
          x="73"
          y="40"
          width="8"
          height="45"
          rx="3"
          fill={wall.shade}
          opacity="0.45"
        />
        {/* Foundation base strip */}
        <rect
          x="17.5"
          y="81.5"
          width="65"
          height="4.5"
          rx="2.2"
          fill={wall.trim}
        />
        {/* Soft under-eave cast shadow */}
        <rect x="19" y="40" width="62" height="4.5" fill="rgba(32, 44, 48, 0.2)" />
      </g>

      {/* Top Silhouette: Roof */}
      {house.roof === 'Pitched' && (
        <g>
          {/* Triangle gable with crisp overhanging eaves */}
          <path
            d="M50 11 L89 41.5 C90.4 42.6 89.6 44.5 87.8 44.5 L12.2 44.5 C10.4 44.5 9.6 42.6 11 41.5 Z"
            fill="var(--roof-main)"
          />
          {/* Sunlit left slope bevel */}
          <path d="M50 14.5 L16 41.5 L50 41.5 Z" fill="var(--roof-secondary)" opacity="0.58" />
          {/* Ridge cap accent */}
          <circle cx="50" cy="12.5" r="2.6" fill="var(--roof-hi)" />
        </g>
      )}

      {house.roof === 'Flat' && (
        <g>
          {/* Modern architectural stepped flat parapet */}
          <rect x="12" y="31" width="76" height="11.5" rx="3.5" fill="var(--roof-main)" />
          <rect x="16" y="26.5" width="68" height="6" rx="2.4" fill="var(--roof-secondary)" />
          {/* Crisp top highlight bar */}
          <rect x="19" y="28" width="62" height="1.8" rx="0.9" fill="var(--roof-hi)" opacity="0.65" />
        </g>
      )}

      {house.roof === 'Dome' && (
        <g>
          {/* Curved arch dome silhouette */}
          <path
            d="M18 42.5 C18 20.5 32 13 50 13 C68 13 82 20.5 82 42.5 Z"
            fill="var(--roof-main)"
          />
          {/* Soft sculptural crown highlight */}
          <path
            d="M27 37 C28 24 38 18 50 18 C42 21 36 27 34 37 Z"
            fill="var(--roof-hi)"
            opacity="0.62"
          />
          {/* Curved cornice band */}
          <rect x="14" y="39" width="72" height="5.5" rx="2.75" fill="var(--roof-secondary)" />
        </g>
      )}

      {/* Center Facade: Window */}
      {house.window === 'Round' && (
        <g>
          {/* Single bold circular porthole window */}
          <circle cx="50" cy="62.5" r="14.5" fill="var(--window-frame)" />
          <circle cx="50" cy="62.5" r="10.8" fill="var(--window-glass)" />
          {/* Soft glass sheen */}
          <path
            d="M42.5 67.5 L51.5 54.5 L55 56 L45.5 69.5 Z"
            fill="#FFFFFF"
            opacity="0.18"
          />
          <circle
            cx="50"
            cy="62.5"
            r="10.8"
            fill="none"
            stroke="rgba(255, 255, 255, 0.14)"
            strokeWidth="1.2"
          />
        </g>
      )}

      {house.window === 'Twin' && (
        <g>
          {/* Left Square Window */}
          <rect x="25.5" y="52" width="20.5" height="20.5" rx="3" fill="var(--window-frame)" />
          <rect x="28.3" y="54.8" width="14.9" height="14.9" rx="1.6" fill="var(--window-glass)" />
          <path d="M29.5 64.5 L36 56 H39 L31 66.5 Z" fill="#FFFFFF" opacity="0.16" />
          <line x1="35.75" y1="54" x2="35.75" y2="70.5" stroke="var(--window-frame)" strokeWidth="2.1" />
          <line x1="27.5" y1="62.25" x2="44" y2="62.25" stroke="var(--window-frame)" strokeWidth="2.1" />
          <rect x="24" y="72" width="23.5" height="3.1" rx="1.5" fill="var(--window-sill)" />

          {/* Right Square Window */}
          <rect x="54" y="52" width="20.5" height="20.5" rx="3" fill="var(--window-frame)" />
          <rect x="56.8" y="54.8" width="14.9" height="14.9" rx="1.6" fill="var(--window-glass)" />
          <path d="M58 64.5 L64.5 56 H67.5 L59.5 66.5 Z" fill="#FFFFFF" opacity="0.16" />
          <line x1="64.25" y1="54" x2="64.25" y2="70.5" stroke="var(--window-frame)" strokeWidth="2.1" />
          <line x1="56" y1="62.25" x2="72.5" y2="62.25" stroke="var(--window-frame)" strokeWidth="2.1" />
          <rect x="52.5" y="72" width="23.5" height="3.1" rx="1.5" fill="var(--window-sill)" />
        </g>
      )}

      {house.window === 'Wide' && (
        <g>
          {/* Wide horizontal 3-pane ribbon window across the facade */}
          <rect x="22.5" y="54.5" width="55" height="15" rx="3" fill="var(--window-frame)" />
          <rect x="25.5" y="57.2" width="49" height="9.6" rx="1.5" fill="var(--window-glass)" />
          {/* Diagonal skylight glint */}
          <path d="M29 66.5 L36.5 57.5 H40.5 L33 66.5 Z" fill="#FFFFFF" opacity="0.16" />
          <path d="M56 66.5 L63.5 57.5 H67.5 L60 66.5 Z" fill="#FFFFFF" opacity="0.14" />
          {/* Two vertical mullions creating 3 crisp panoramic panes */}
          <line x1="41.8" y1="56.5" x2="41.8" y2="67.5" stroke="var(--window-frame)" strokeWidth="2.6" />
          <line x1="58.2" y1="56.5" x2="58.2" y2="67.5" stroke="var(--window-frame)" strokeWidth="2.6" />
          {/* Wide horizontal sill */}
          <rect x="20.5" y="69" width="59" height="3.2" rx="1.5" fill="var(--window-sill)" />
        </g>
      )}
    </svg>
  );
}
