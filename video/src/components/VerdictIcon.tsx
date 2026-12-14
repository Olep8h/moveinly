/** A check for "fits", a cross for "in the way", drawn in the text's colour. */
export function VerdictIcon(props: { fits: boolean; size?: number }) {
  const size = props.size ?? 28
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {props.fits ? (
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      ) : (
        <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
      )}
    </svg>
  )
}
