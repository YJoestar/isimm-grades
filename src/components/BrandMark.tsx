export function BrandMark({
  size = 28,
  monochrome = false,
  title,
}: {
  size?: number;
  monochrome?: boolean;
  title?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <path
        d="M7 4V28M14 4V28"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="square"
      />
      <path d="M3 17H29" stroke="currentColor" strokeWidth="2.5" />
      <rect
        x="22"
        y="12"
        width="6"
        height="6"
        fill={monochrome ? 'currentColor' : 'var(--color-accent)'}
      />
    </svg>
  );
}
