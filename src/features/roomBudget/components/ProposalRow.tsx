import { Button } from '#/components/ui/button'
import { ProductPhoto } from '#/features/catalogue/components/ProductPhoto'
import { StyleMark } from '#/features/catalogue/components/StyleMark'
import { shopName } from '#/features/catalogue/shopNames'
import { formatPrice } from '#/features/products/price'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { placeText, refusalText } from '../proposalText'
import { SWAP_ATTRIBUTE } from '../useRoomBudgetPanel'
import { PickStatus } from './PickStatus'
import type { ReactNode } from 'react'
import type { ProposalRowView } from '../proposalTypes'

/** What a place without a pick says instead of a product. */
function emptyText(kind: ProposalRowView['state']['kind']): string {
  switch (kind) {
    case 'left-out':
      return m.room_budget_left_out()
    case 'loading':
      return m.catalogue_loading()
    case 'failed':
      return m.room_budget_failed()
    case 'none-fits':
      return m.room_budget_none_fits()
    case 'too-many':
      return m.room_budget_too_many()
    default:
      return m.room_budget_no_pick()
  }
}

/**
 * One place of the room (mockup A): its stand-in and size, the proposed product with how it
 * fits, the taste mark, "Your pick", the shop and the price; Swap, the include box, and "Let us
 * choose" on a pin. The alternatives open under it.
 */
export function ProposalRow(props: {
  row: ProposalRowView
  isIncluded: boolean
  alternativesId: string
  isOpen: boolean
  onToggle: () => void
  onInclude: (isIncluded: boolean) => void
  onUnpin: () => void
  onRetry: () => void
  onHover: (isOver: boolean) => void
  index: number
  children?: ReactNode
}) {
  const { row } = props
  const locale = getLocale()
  const state = row.state
  const pick = state.kind === 'pick' ? state : null
  return (
    <li
      data-testid="room-budget-row"
      className={cn(
        'grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-start gap-3 rounded-lg p-2',
        state.kind === 'left-out' && 'opacity-60',
      )}
      onPointerEnter={() => props.onHover(true)}
      onPointerLeave={() => props.onHover(false)}
      onFocus={() => props.onHover(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          props.onHover(false)
      }}
    >
      <ProductPhoto
        src={pick?.card.imageUrl ?? null}
        index={props.index}
        className="w-14"
      />
      <div className="flex min-w-0 flex-col gap-0.5 text-xs">
        <span className="text-muted-foreground">
          {placeText(row.name, row.width, row.depth, locale)}
        </span>
        {pick ? (
          <>
            <span className="truncate text-sm font-medium">
              {pick.card.name}
            </span>
            <span className="flex flex-wrap items-center gap-1.5">
              <PickStatus status={pick.status} />
              {pick.card.matchesStyle && <StyleMark />}
              {pick.isPinned && (
                <span className="bg-secondary text-primary rounded-full px-2 py-0.5 font-medium">
                  {m.room_budget_your_pick()}
                </span>
              )}
            </span>
            <span className="text-muted-foreground">
              {shopName(pick.card.shop)}
            </span>
          </>
        ) : (
          <span className="text-muted-foreground text-sm">
            {emptyText(state.kind)}
          </span>
        )}
        {state.kind === 'failed' && (
          <Button
            size="sm"
            variant="secondary"
            className="mt-1 w-fit"
            onClick={props.onRetry}
          >
            {m.states_try_again()}
          </Button>
        )}
        {row.refusal !== null && (
          <span className="text-destructive font-medium">
            {refusalText(row.refusal, locale)}
          </span>
        )}
      </div>
      <div className="flex flex-col items-end gap-1">
        {pick && (
          <span className="text-sm font-semibold tabular-nums">
            {formatPrice(pick.card.price, pick.card.currency, locale)}
          </span>
        )}
        <span className="flex items-center gap-1">
          {state.kind !== 'left-out' && row.hasAlternatives && (
            <Button
              size="sm"
              variant="ghost"
              {...{ [SWAP_ATTRIBUTE]: row.itemId }}
              aria-label={m.room_budget_swap_for({ name: row.name })}
              aria-expanded={props.isOpen}
              aria-controls={props.isOpen ? props.alternativesId : undefined}
              onClick={props.onToggle}
            >
              {m.room_budget_swap()}
            </Button>
          )}
          <input
            type="checkbox"
            className="accent-primary size-4"
            checked={props.isIncluded}
            aria-label={m.room_budget_include({ name: row.name })}
            onChange={(event) => props.onInclude(event.currentTarget.checked)}
          />
        </span>
        {pick?.isPinned && (
          <Button
            size="sm"
            variant="ghost"
            aria-label={m.room_budget_let_us_choose_for({ name: row.name })}
            onClick={props.onUnpin}
          >
            {m.room_budget_let_us_choose()}
          </Button>
        )}
      </div>
      {props.children}
    </li>
  )
}
