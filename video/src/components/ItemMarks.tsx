import { COLORS } from '../theme'

/**
 * A few lines inside a piece so it reads as what it is (like the home page's plan): a sofa's back
 * and arms, a bed's pillows, a hob's rings. In the item's own frame: x across its width from the
 * middle, y from its back (negative) to its front, in millimetres.
 */
export function ItemMarks(props: {
  kind: string
  width: number
  depth: number
  stroke: number
}) {
  const { kind, width: w, depth: d, stroke } = props
  const line = { fill: 'none', stroke: COLORS.itemOutline, strokeWidth: stroke }
  const left = -w / 2
  const back = -d / 2
  if (kind.startsWith('sofa') || kind === 'armchair') {
    const backDepth = Math.min(220, d / 4)
    const arm = Math.min(200, w / 8)
    const seats = w >= 2600 ? 3 : 2
    const seatWidth = (w - 2 * arm) / seats
    return (
      <g {...line}>
        <rect x={left} y={back} width={w} height={backDepth} rx={60} />
        <rect
          x={left}
          y={back + backDepth}
          width={arm}
          height={d - backDepth}
          rx={50}
        />
        <rect
          x={w / 2 - arm}
          y={back + backDepth}
          width={arm}
          height={d - backDepth}
          rx={50}
        />
        {Array.from({ length: seats - 1 }, (_, index) => {
          const x = left + arm + seatWidth * (index + 1)
          return (
            <line
              key={index}
              x1={x}
              y1={back + backDepth}
              x2={x}
              y2={d / 2 - 40}
            />
          )
        })}
      </g>
    )
  }
  if (kind === 'bed' || kind === 'bed_single') {
    const pillows = w >= 1400 ? 2 : 1
    const pillowWidth = Math.min(600, (w - 120) / pillows - 40)
    return (
      <g {...line}>
        {Array.from({ length: pillows }, (_, index) => (
          <rect
            key={index}
            x={left + (w * (index + 0.5)) / pillows - pillowWidth / 2}
            y={back + 100}
            width={pillowWidth}
            height={Math.min(380, d / 5)}
            rx={80}
          />
        ))}
        <line x1={left} y1={back + d * 0.36} x2={w / 2} y2={back + d * 0.36} />
      </g>
    )
  }
  if (kind === 'chair') {
    return (
      <rect
        {...line}
        x={left + 30}
        y={back}
        width={w - 60}
        height={d * 0.2}
        rx={40}
      />
    )
  }
  if (kind === 'kitchen_sink') {
    return (
      <rect
        {...line}
        x={left + 80}
        y={back + 90}
        width={w - 160}
        height={d - 200}
        rx={60}
      />
    )
  }
  if (kind === 'kitchen_hob') {
    return (
      <g {...line}>
        {[-1, 1].flatMap((sx) =>
          [-1, 1].map((sy) => (
            <circle
              key={`${sx}${sy}`}
              cx={(sx * w) / 4.5}
              cy={(sy * d) / 4.5}
              r={Math.min(w, d) / 7}
            />
          )),
        )}
      </g>
    )
  }
  if (kind === 'wardrobe' || kind === 'hall_wardrobe') {
    return (
      <g {...line}>
        <line x1={left} y1={d / 2 - 60} x2={w / 2} y2={d / 2 - 60} />
        <line x1={0} y1={back} x2={0} y2={d / 2} />
      </g>
    )
  }
  if (kind === 'bathtub') {
    return (
      <rect
        {...line}
        x={left + 80}
        y={back + 80}
        width={w - 160}
        height={d - 160}
        rx={180}
      />
    )
  }
  if (kind === 'toilet') {
    return (
      <g {...line}>
        <rect x={left + 20} y={back} width={w - 40} height={d * 0.28} rx={30} />
        <ellipse cx={0} cy={back + d * 0.62} rx={w / 2 - 40} ry={d * 0.32} />
      </g>
    )
  }
  if (kind === 'washbasin') {
    return <ellipse {...line} cx={0} cy={60} rx={w / 2 - 90} ry={d / 2 - 110} />
  }
  if (kind === 'washing_machine') {
    return <circle {...line} cx={0} cy={0} r={Math.min(w, d) / 3} />
  }
  return null
}
