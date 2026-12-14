import { COLORS } from '../theme'

/** An item's size, written by it on the plan like the editor's dimension labels (frame pixels). */
export function SizeTag(props: {
  text: string
  x: number
  y: number
  shown: number
}) {
  return (
    <div
      style={{
        position: 'absolute',
        left: props.x,
        top: props.y,
        translate: `-50% ${-50 + (1 - props.shown) * 30}%`,
        opacity: Math.min(1, props.shown * 1.5),
        padding: '8px 18px',
        borderRadius: 12,
        backgroundColor: COLORS.card,
        border: `2px solid ${COLORS.accent}`,
        color: COLORS.accent,
        fontSize: 26,
        fontWeight: 600,
        whiteSpace: 'nowrap',
        boxShadow: '0 6px 16px rgba(15, 15, 15, 0.08)',
      }}
    >
      {props.text}
    </div>
  )
}
