import { FROM_MIDDLE, revealStep } from './revealStep'

const ITEM = 'fill-card stroke-muted-foreground'
const SEAT = 'fill-primary/10 stroke-primary'

/**
 * The furniture on the home page's plan (H1), each piece landing in turn: a sofa, a coffee table, a
 * bed, a kitchen run with a hob and a sink, a kitchen table, a hall wardrobe, a bathtub, a toilet
 * and a basin.
 */
export function RevealFurniture() {
  const item = (index: number) => revealStep('item', index, FROM_MIDDLE)
  return (
    <g strokeWidth="1.5" className="home-thin">
      <g {...item(0)}>
        <rect x="70" y="80" width="190" height="56" rx="8" className={ITEM} />
        <rect x="80" y="92" width="170" height="36" rx="6" className={SEAT} />
      </g>
      <g {...item(1)}>
        <rect x="105" y="178" width="110" height="44" rx="4" className={ITEM} />
      </g>
      <g {...item(2)}>
        <rect x="392" y="70" width="86" height="108" rx="6" className={ITEM} />
        <rect x="399" y="76" width="72" height="22" rx="4" className={SEAT} />
      </g>
      <g {...item(3)}>
        <rect x="44.5" y="254" width="32" height="32" className={ITEM} />
        <rect x="44.5" y="286" width="32" height="32" className={ITEM} />
        {[
          [53, 295],
          [67, 295],
          [53, 309],
          [67, 309],
        ].map(([cx, cy]) => (
          <circle
            key={`${cx},${cy}`}
            cx={cx}
            cy={cy}
            r="4"
            strokeWidth="1"
            className={ITEM}
          />
        ))}
        <rect x="44.5" y="318" width="32" height="32" className={ITEM} />
        <rect x="49.5" y="323" width="22" height="22" rx="4" className={SEAT} />
        <rect x="44.5" y="350" width="32" height="26" className={ITEM} />
      </g>
      <g {...item(4)}>
        <ellipse cx="122" cy="333" rx="28" ry="28" className={ITEM} />
      </g>
      <g {...item(5)}>
        <rect x="326" y="348" width="70" height="28" className={ITEM} />
        <line
          x1="361"
          y1="348"
          x2="361"
          y2="376"
          strokeWidth="1"
          className="stroke-muted-foreground"
        />
      </g>
      <g {...item(6)}>
        <rect x="404" y="254" width="92" height="39" rx="10" className={ITEM} />
        <rect x="410" y="260" width="80" height="27" rx="12" className={SEAT} />
      </g>
      <g {...item(7)}>
        <rect x="482" y="366" width="24" height="10" rx="2" className={ITEM} />
        <ellipse cx="494" cy="354" rx="10" ry="12" className={ITEM} />
      </g>
      <g {...item(8)}>
        <rect x="495" y="298" width="20" height="36" rx="4" className={ITEM} />
        <ellipse cx="504" cy="316" rx="6" ry="11" className={SEAT} />
      </g>
    </g>
  )
}
