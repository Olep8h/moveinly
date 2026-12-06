import { m } from '#/paraglide/messages'
import { DemoHandover } from '../demo/DemoHandover'
import { PRODUCT_DEMO_MS, productDemoAt } from '../demo/productDemo'
import { useStepDemo } from '../demo/useStepDemo'

/** How far a part of the card rises as it comes in (picture px). */
const RISE = 6

/**
 * Step 5: a shop's link becomes a product with its size and price. Opened, the step first shows it
 * once (`productDemo.ts`, 4.2 s): the link is typed and read, and the card fills in; then "Replay".
 * Under reduced motion there is none: the picture is as the demo leaves it.
 */
export function ProductPicture() {
  const demo = useStepDemo('product', PRODUCT_DEMO_MS, () => {})
  const frame = productDemoAt(demo.isPlaying ? demo.elapsed : PRODUCT_DEMO_MS)
  const rising = (shown: number) => ({
    opacity: shown,
    transform: `translateY(${(1 - shown) * RISE}px)`,
  })
  return (
    <div className="flex h-full w-full flex-col">
      <svg
        viewBox="0 0 360 240"
        role="img"
        aria-label={m.home_picture_product()}
        className="block min-h-0 w-full flex-1"
      >
        <rect
          x="20"
          y="30"
          width="230"
          height="36"
          rx="8"
          className="fill-background stroke-foreground/15"
        />
        <text x="34" y="53" fontSize="12" className="fill-muted-foreground">
          {frame.typed}
          {frame.caret && <tspan className="fill-foreground">|</tspan>}
        </text>
        <g opacity={frame.reading} aria-hidden="true">
          {[0, 1, 2].map((dot) => (
            <circle
              key={dot}
              cx={222 + dot * 9}
              cy={48}
              r={2.5}
              className="fill-primary"
            />
          ))}
        </g>
        <g style={rising(frame.card)}>
          <rect
            x="110"
            y="90"
            width="230"
            height="120"
            rx="12"
            className="fill-card stroke-foreground/15"
          />
        </g>
        <g style={rising(frame.picture)}>
          <rect x="124" y="104" width="92" height="92" rx="8" fill="#e9e2d6" />
        </g>
        <g style={rising(frame.name)}>
          <text
            x="228"
            y="124"
            fontSize="13"
            fontWeight="600"
            className="fill-foreground"
          >
            Sofa Lido
          </text>
        </g>
        <g style={rising(frame.size)}>
          <text x="228" y="144" fontSize="12" className="fill-muted-foreground">
            198 × 92 × 80 cm
          </text>
        </g>
        <g style={rising(frame.price)}>
          <text
            x="228"
            y="176"
            fontSize="15"
            fontWeight="700"
            className="fill-foreground"
          >
            12 990 Kč
          </text>
        </g>
      </svg>
      <DemoHandover
        text={m.home_demo_product_handover()}
        isPlaying={demo.isPlaying}
        canReplay={demo.canReplay}
        onReplay={demo.replay}
      />
    </div>
  )
}
