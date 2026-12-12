import { COLORS } from '../theme'

/** A neutral drawing of a sofa in place of a shop's photo (no real product is shown). */
export function ProductPicture(props: { width: number; height: number }) {
  return (
    <svg
      width={props.width}
      height={props.height}
      viewBox="0 0 180 130"
      style={{
        display: 'block',
        borderRadius: 16,
        backgroundColor: COLORS.ground,
      }}
    >
      <rect x="22" y="40" width="136" height="44" rx="12" fill="#a9cdee" />
      <rect x="14" y="62" width="26" height="40" rx="10" fill="#8dbbe6" />
      <rect x="140" y="62" width="26" height="40" rx="10" fill="#8dbbe6" />
      <rect x="36" y="70" width="108" height="28" rx="8" fill="#bcd9f3" />
      <line x1="90" y1="72" x2="90" y2="96" stroke="#8dbbe6" strokeWidth="2" />
      <rect x="26" y="100" width="6" height="12" rx="2" fill="#8a7b6e" />
      <rect x="148" y="100" width="6" height="12" rx="2" fill="#8a7b6e" />
    </svg>
  )
}
