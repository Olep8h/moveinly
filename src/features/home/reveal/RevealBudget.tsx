import { m } from '#/paraglide/messages'
import { FROM_LEFT, FROM_MIDDLE, revealStep } from './revealStep'
import type { RevealContent } from './revealContent'
import type { Ref } from 'react'

const TRACK = 328

/**
 * The end of the home page's plan (H1): a real product's price lands on the sofa, and the living
 * room's budget comes in, its bar filling while the sum counts up (`useRevealCounts`).
 */
export function RevealBudget(props: {
  content: RevealContent
  spentRef: Ref<SVGTSpanElement>
  barRef: Ref<SVGRectElement>
}) {
  const { content } = props
  return (
    <>
      <g
        {...revealStep('tag', 0, FROM_MIDDLE)}
        className="home-label home-label-soft"
      >
        <rect
          x="75"
          y="96"
          width="180"
          height="26"
          rx="13"
          strokeWidth="1.5"
          className="fill-card stroke-primary"
        />
        <text
          x="165"
          y="113"
          textAnchor="middle"
          fontSize="11"
          className="fill-primary font-semibold tabular-nums"
        >
          {m.home_reveal_sofa({ price: content.price })}
        </text>
      </g>
      <g
        {...revealStep('budget', 0, FROM_MIDDLE)}
        className="home-label home-label-top-left home-thin"
      >
        <rect
          x="40"
          y="398"
          width="360"
          height="56"
          rx="10"
          className="fill-card stroke-foreground/12"
        />
        <text
          x="56"
          y="420"
          fontSize="12"
          className="fill-muted-foreground font-medium"
        >
          {m.home_reveal_budget()}
        </text>
        <text
          x="384"
          y="420"
          textAnchor="end"
          fontSize="12"
          className="fill-foreground font-semibold tabular-nums"
        >
          <tspan ref={props.spentRef}>{content.spent(1)}</tspan>
          {` / ${content.budget}`}
        </text>
        <rect
          x="56"
          y="432"
          width={TRACK}
          height="8"
          rx="4"
          className="fill-foreground/8"
        />
        <rect
          ref={props.barRef}
          {...revealStep('bar', 0, FROM_LEFT)}
          x="56"
          y="432"
          width={Math.round(TRACK * content.filled)}
          height="8"
          rx="4"
          className="fill-primary"
        />
      </g>
    </>
  )
}
