/* Original geometric linework inspired by campus columns and grade-sheet rows.
   No campus photography or institutional marks are reproduced. */
export function ArchitecturalRule({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 420 260"
      fill="none"
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="xMinYMid slice"
    >
      <g stroke="var(--color-border)" strokeWidth="1">
        <path d="M0 36H420M0 76H420M0 116H420M0 156H420M0 196H420M0 236H420" />
        <path d="M32 0V260M96 0V260M224 0V260M288 0V260M352 0V260" />
      </g>
      <g stroke="var(--color-brand)" strokeWidth="3" strokeLinecap="square">
        <path className="architecturalColumn" d="M96 20V240M160 20V240M288 20V240" />
      </g>
      <path className="architecturalCrossbar" d="M32 156H352" stroke="var(--color-brand)" strokeWidth="2" />
      <rect x="224" y="146" width="10" height="10" fill="var(--color-accent)" />
      <rect x="160" y="76" width="10" height="10" fill="var(--color-accent)" opacity="0.45" />
    </svg>
  );
}
