import { formatPrice } from '#/features/products/price'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import type { RoomProposalView } from '../proposalTypes'

/** "21 640 Kč of 30 000 Kč · 8 360 Kč left", or "Over by …" in red, with a bar. */
export function BudgetMeter(props: {
  meter: NonNullable<RoomProposalView['meter']>
  currency: string
}) {
  const { meter } = props
  const locale = getLocale()
  const price = (minor: number) => formatPrice(minor, props.currency, locale)
  const text = m.room_budget_meter({
    spent: price(meter.spent),
    budget: price(meter.budget),
  })
  const share = Math.min(1, meter.spent / Math.max(1, meter.budget))
  const isOver = meter.over !== null
  return (
    <div className="flex flex-col gap-1">
      <div
        role="meter"
        aria-label={m.room_budget_meter_label()}
        aria-valuemin={0}
        aria-valuemax={meter.budget}
        aria-valuenow={Math.min(meter.spent, meter.budget)}
        aria-valuetext={text}
        className="bg-accent h-1.5 overflow-hidden rounded-full"
      >
        <div
          className={cn(
            // A5: the bar settles at its new level (quick enough to follow the slider).
            'h-full origin-left rounded-full transition-transform duration-(--duration-slow) ease-(--ease-settle)',
            isOver ? 'bg-destructive' : 'bg-primary',
          )}
          style={{ transform: `scaleX(${share})` }}
        />
      </div>
      <p className="flex justify-between gap-2 text-xs tabular-nums">
        <span>{text}</span>
        {meter.over !== null ? (
          <span className="text-destructive font-medium">
            {m.room_budget_over({ amount: price(meter.over) })}
          </span>
        ) : (
          <span className="text-muted-foreground">
            {m.room_budget_left({ amount: price(meter.left ?? 0) })}
          </span>
        )}
      </p>
    </div>
  )
}
