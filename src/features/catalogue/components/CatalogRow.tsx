import { useId } from 'react'
// Motion's `m` (the strict, lazy one), named apart from the messages' `m`.
import { m as animated } from 'motion/react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { detailsText, isPartnerLink, priceOf } from '../cardText'
import { MOTION } from '#/lib/motion'
import { ProductPhoto } from './ProductPhoto'
import { StyleMark } from './StyleMark'
import { shopLinkEvents } from '#/features/events/shopLink'
import type { KeyboardEvent, MouseEvent } from 'react'
import type { CatalogueCardView } from '../remote'

/** Rows after this many come in together, not one by one. */
const STAGGERED = 12

/**
 * A product of the page (mockup B): picture, name, "shop · size · seats", the shop's old price,
 * the price, "Put on a plan" and the link to the shop. A click or Enter on the row opens the
 * product's sheet.
 */
export function CatalogRow(props: {
  card: CatalogueCardView
  /** The row's place in the whole list, from 0. */
  index: number
  tabIndex: number
  /** True only while a new result is first shown: rows mounted later (scrolling) do not move. */
  animateIn: boolean
  onOpen: (card: CatalogueCardView) => void
  onPutOnPlan: (card: CatalogueCardView) => void
}) {
  const { card } = props
  const nameId = useId()
  const hintId = useId()
  const isPartner = isPartnerLink(card)
  const onClick = (event: MouseEvent<HTMLElement>) => {
    if ((event.target as Element).closest('a, button')) return
    props.onOpen(card)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Enter' || event.target !== event.currentTarget) return
    event.preventDefault()
    props.onOpen(card)
  }
  return (
    <animated.div
      role="listitem"
      data-testid="catalog-row"
      data-roving-id={card.id}
      tabIndex={props.tabIndex}
      aria-labelledby={nameId}
      aria-describedby={hintId}
      aria-keyshortcuts="Enter"
      initial={props.animateIn ? { opacity: 0, y: 8 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: MOTION.fast,
        ease: MOTION.enter,
        delay: props.animateIn ? Math.min(props.index, STAGGERED) * 0.03 : 0,
      }}
      onClick={onClick}
      onKeyDown={onKeyDown}
      className="hover:bg-card focus-visible:ring-ring flex cursor-pointer gap-4 rounded-xl border border-transparent p-3 transition-colors outline-none hover:border-[var(--border)] focus-visible:ring-2"
    >
      <span id={hintId} className="sr-only">
        {m.catalogue_row_hint()}
      </span>
      <ProductPhoto
        src={card.imageUrl}
        index={props.index}
        className="w-20 self-start sm:w-28"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline gap-3">
          <span id={nameId} className="line-clamp-2 flex-1 text-sm font-medium">
            {card.name}
          </span>
          <span className="text-base font-semibold whitespace-nowrap tabular-nums">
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
        {card.matchesStyle && (
          <span className="self-start">
            <StyleMark />
          </span>
        )}
        <div className="mt-auto flex flex-wrap items-center justify-end gap-2 pt-1">
          <a
            href={card.affiliateUrl}
            {...shopLinkEvents}
            target="_blank"
            rel={
              isPartner
                ? 'sponsored noopener noreferrer'
                : 'noopener noreferrer'
            }
            aria-label={
              isPartner
                ? m.catalog_open_in_shop_partner()
                : m.catalog_open_in_shop()
            }
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-md px-1.5 py-1 text-xs outline-none focus-visible:ring-2"
          >
            {m.catalog_shop()}
            <span aria-hidden="true"> ↗</span>
            {isPartner && ` · ${m.product_partner_link()}`}
          </a>
          <Button size="sm" onClick={() => props.onPutOnPlan(card)}>
            {m.catalog_put_on_plan()}
          </Button>
        </div>
      </div>
    </animated.div>
  )
}
