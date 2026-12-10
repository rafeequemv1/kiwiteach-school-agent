import { landingTheme } from '../theme/landingTheme';

/* Product logo marks — small inline SVGs so the pages need no image assets. */

/** KiwiScan: black rounded tile with a "T"-like scan mark and a purple dot (matches the app icon). */
export function KiwiScanLogoMark({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} role="img" aria-label="KiwiScan logo">
      <rect x="2" y="2" width="44" height="44" rx="12" fill="#111114" />
      <path d="M13 15h22M24 15v19" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="35" cy="13" r="4.2" fill="#8b5cf6" />
    </svg>
  );
}

/** KiwiTable: navy tile with a 3×3 grid and one teal "substituted" cell. */
export function KiwiTableLogoMark({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} role="img" aria-label="KiwiTable logo">
      <rect x="2" y="2" width="44" height="44" rx="12" fill={landingTheme.colors.navy} />
      {[0, 1, 2].map((r) =>
        [0, 1, 2].map((c) => {
          const highlight = r === 1 && c === 2;
          return (
            <rect
              key={`${r}-${c}`}
              x={11 + c * 9.5}
              y={11 + r * 9.5}
              width="7.5"
              height="7.5"
              rx="2"
              fill={highlight ? landingTheme.colors.accent : 'rgba(255,255,255,0.85)'}
            />
          );
        }),
      )}
    </svg>
  );
}

/** KiwiTeach core platform mark used in RelatedProducts. */
export function KiwiTeachTileMark({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} role="img" aria-label="KiwiTeach logo">
      <rect
        x="2"
        y="2"
        width="44"
        height="44"
        rx="12"
        fill="#ffffff"
        stroke="#e4e4e7"
        strokeWidth="2"
      />
      <path
        d="M14 14h20M24 14v20"
        stroke={landingTheme.colors.navy}
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <circle cx="34" cy="34" r="4" fill={landingTheme.colors.accentWarm} />
    </svg>
  );
}
