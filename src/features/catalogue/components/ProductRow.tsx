import { useId } from 'react'
// Motion's `m` (the strict, lazy one), named apart from the messages' `m`.
import { m as animated } from 'motion/react'
import { Button } from '#/components/ui/button'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { statusText } from '../cardStatus'
import { detailsText, isPartnerLink, priceOf } from '../cardText'
import { MOTION } from '../motion'
import { STATUS_TEXT } from '../statusStyle'
import { ProductPhoto } from './ProductPhoto'
import { RoomBar } from './RoomBar'
import { StyleMark } from './StyleMark'
import type { FocusEvent, KeyboardEvent, MouseEvent } from 'react'
import type { CardStatus } from '../cardStatus'
import type { CatalogueCardView } from '../remote'

/** Rows after this many come in together, not one by one. */
const STAGGERED = 12

export interface ProductRowProps {
  card: CatalogueCardView
  status: CardStatus
  /** The pointer is over the row, or the focus in it (the card), or it left (null). */
  onHover: (card: CatalogueCardView | null) => void
  onChoose: (card: CatalogueCardView) => void
  /** A tap or click on the row itself (not on its buttons): marks it, never chooses. */
  onMark: (card: CatalogueCardView) => void
  isMarked: boolean
  /** The row's place in the whole list, from 0. */
  index: number
  /** True only while a new result is first shown: rows mounted later (scrolling) do not move. */
  animateIn: boolean
  tabIndex: number
  /** False when something around the row is the list's item already (the virtual list). */
  isListItem?: boolean
}

/** One product of the list: photo, name, price, size, how it fits the place, the shop and "Choose". */
export function ProductRow(props: ProductRowProps) {
  const { card, status, onHover, onChoose } = props
  const nameId = useId()
  const hintId = useId()
  const isPartner = isPartnerLink(card)
  const onClick = (event: MouseEvent<HTMLElement>) => {
    if ((event.target as Element).closest('a, button')) return
    props.onMark(card)
    onHover(card)
  }
  const onBlur = (event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) onHover(null)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Enter' || event.target !== event.currentTarget) return
    event.preventDefault()
    onChoose(card)
  }
  return (
    <animated.div
      role={props.isListItem === false ? undefined : 'listitem'}
      data-testid="catalogue-row"
      data-roving-id={card.id}
      tabIndex={props.tabIndex}
      aria-labelledby={nameId}
      // Said after the name: the row is chosen with Enter (review of 2026-11-30).
      aria-describedby={hintId}
      aria-keyshortcuts="Enter"
      aria-current={props.isMarked || undefined}
      initial={props.animateIn ? { opacity: 0, y: 8 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: MOTION.fast,
        ease: MOTION.enter,
        delay: props.animateIn ? Math.min(props.index, STAGGERED) * 0.03 : 0,
      }}
      // A mouse only: a tap shows the ghost by its click, and a touch leaves nothing hovered.
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') onHover(card)
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') onHover(null)
      }}
      onFocus={() => onHover(card)}
      onBlur={onBlur}
      onClick={onClick}
      onKeyDown={onKeyDown}
      className={cn(
        'hover:bg-accent focus-visible:ring-ring flex gap-3 rounded-xl p-2 transition-colors outline-none focus-visible:ring-2',
        props.isMarked && 'bg-accent',
      )}
    >
      <span id={hintId} className="sr-only">
        {m.catalogue_row_hint()}
      </span>
      <ProductPhoto src={card.imageUrl} index={props.index} className="w-24" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline gap-2">
          <span id={nameId} className="flex-1 truncate text-sm font-medium">
            {card.name}
          </span>
          <span className="text-sm font-semibold tabular-nums">
            {priceOf(card.price, card)}
          </span>
        </div>
        {card.oldPrice !== null && (
          <p className="text-muted-foreground text-right text-xs">
            <s className="tabular-nums">{priceOf(card.oldPrice, card)}</s>{' '}
            {m.catalogue_old_price()}
          </p>
        )}
        <p className="text-muted-foreground text-xs">{detailsText(card)}</p>
        <RoomBar status={status} />
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          {card.matchesStyle && <StyleMark />}
          <span
            className={cn('text-xs font-medium', STATUS_TEXT[status.status])}
          >
            {statusText(status)}
          </span>
          <div className="ml-auto flex items-center gap-1">
            <a
              href={card.affiliateUrl}
              target="_blank"
              rel={
                isPartner
                  ? 'sponsored noopener noreferrer'
                  : 'noopener noreferrer'
              }
              className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-md px-1.5 py-1 text-xs outline-none focus-visible:ring-2"
            >
              {m.product_open_in_shop()}
              <span aria-hidden="true"> ↗</span>
              {isPartner && ` · ${m.product_partner_link()}`}
            </a>
            <Button
              size="sm"
              className="h-7 px-3 text-xs"
              onClick={() => onChoose(card)}
            >
              {m.catalogue_choose()}
            </Button>
          </div>
        </div>
      </div>
    </animated.div>
  )
}
