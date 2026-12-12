import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { CATALOGUE_DEMO_MS, catalogueDemoAt } from '../demo/catalogueDemo'
import { DemoHandover } from '../demo/DemoHandover'
import { useStepDemo } from '../demo/useStepDemo'
import { SofaDemoCursor } from '../play/SofaDemoCursor'

/** How far a card rises as it comes in (picture px). */
const RISE = 8

const rising = (shown: number) => ({
  opacity: shown,
  transform: `translateY(${(1 - shown) * RISE}px)`,
})

/**
 * Step 6: products from the catalogue that fit the place, and one's outline on the plan. Opened, the
 * step first shows it once (`catalogueDemo.ts`, 4 s): the place, the cards that fit, the first one
 * picked; then "Replay". Under reduced motion there is none: the picture is as the demo leaves it.
 */
export function CataloguePicture() {
  const demo = useStepDemo('catalogue', CATALOGUE_DEMO_MS, () => {})
  const frame = catalogueDemoAt(
    demo.isPlaying ? demo.elapsed : CATALOGUE_DEMO_MS,
  )
  return (
    <div className="flex h-full w-full flex-col">
      <svg
        viewBox="0 0 360 240"
        role="img"
        aria-label={m.home_picture_catalogue()}
        className="block min-h-0 w-full flex-1"
      >
        <rect
          x="20"
          y="20"
          width="150"
          height="200"
          strokeWidth="6"
          className="fill-card stroke-foreground/85"
        />
        <rect
          x="40"
          y="30"
          width="110"
          height="46"
          rx="6"
          fill="none"
          strokeWidth="2.5"
          strokeDasharray="6 4"
          opacity={frame.place}
          className={cn(
            'transition-colors duration-(--duration-base)',
            frame.chosen ? 'stroke-primary' : 'stroke-muted-foreground',
          )}
        />
        <g style={rising(frame.cards[0])}>
          <rect
            x="190"
            y="24"
            width="150"
            height="50"
            rx="8"
            strokeWidth={frame.chosen ? 2 : 1}
            className={cn(
              'fill-card transition-colors duration-(--duration-base)',
              frame.chosen ? 'stroke-primary' : 'stroke-foreground/15',
            )}
          />
          <text
            x="202"
            y="45"
            fontSize="12"
            fontWeight="600"
            className="fill-foreground"
          >
            Sofa Lido
          </text>
          <text
            x="202"
            y="63"
            fontSize="10"
            className="fill-fit home-label home-label-start"
          >
            {m.catalogue_status_fits_plain()} · 4 cm
          </text>
        </g>
        <g style={rising(frame.cards[1])}>
          <rect
            x="190"
            y="84"
            width="150"
            height="50"
            rx="8"
            className="fill-card stroke-foreground/15"
          />
          <text
            x="202"
            y="105"
            fontSize="12"
            fontWeight="600"
            className="fill-foreground"
          >
            Sofa Nord
          </text>
          <text
            x="202"
            y="123"
            fontSize="10"
            className="fill-snug home-label home-label-start"
          >
            {m.catalogue_status_snug_plain()} · 1 cm
          </text>
        </g>
        {frame.cursor && <SofaDemoCursor cursor={frame.cursor} />}
      </svg>
      <DemoHandover
        text={m.home_demo_catalogue_handover()}
        isPlaying={demo.isPlaying}
        canReplay={demo.canReplay}
        onReplay={demo.replay}
      />
    </div>
  )
}
