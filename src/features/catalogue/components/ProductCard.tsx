import { useId } from 'react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { isPartnerLink, priceOf } from '../cardText'
import { shopName } from '../shopNames'
import { ProductPhoto } from './ProductPhoto'
import { SizeBadge } from './SizeBadge'
import { StyleMark } from './StyleMark'
import type { CatalogueCardView } from '../remote'

/**
 * A product of the page (mockup C): a large photo with the size on it, name and price, the shop,
 * the shop's own old price, "Put on a plan" and the link to the shop. Every card of a row is as
 * tall as the others: the name keeps two lines and the old price its line, also when empty.
 */
export function ProductCard(props: {
  card: CatalogueCardView
  /** The card's place in the whole grid, from 0: the first few photos load at once. */
  index: number
  onPutOnPlan: (card: CatalogueCardView) => void
}) {
  const { card } = props
  const nameId = useId()
  const isPartner = isPartnerLink(card)
  const details = [
    shopName(card.shop),
    ...(card.variantCount > 1
      ? [m.catalogue_variants({ count: card.variantCount })]
      : []),
    ...(card.available ? [] : [m.catalogue_not_in_stock()]),
  ].join(' · ')
  return (
    <article
      data-testid="catalog-card"
      aria-labelledby={nameId}
      className="bg-card flex h-full flex-col overflow-hidden rounded-xl border motion-safe:transition-transform motion-safe:duration-200 motion-safe:focus-within:-translate-y-0.5 motion-safe:hover:-translate-y-0.5"
    >
      <div className="relative">
        <ProductPhoto
          src={card.imageUrl}
          index={props.index}
          className="w-full rounded-none"
        />
        <SizeBadge card={card} />
        {card.matchesStyle && (
          <span className="absolute top-2.5 left-2.5">
            <StyleMark />
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 px-3.5 pt-3 pb-3.5">
        <div className="flex items-baseline gap-2">
          <h2
            id={nameId}
            className="line-clamp-2 min-h-[2lh] flex-1 text-sm font-medium"
          >
            {card.name}
          </h2>
          <span className="text-base font-semibold whitespace-nowrap tabular-nums">
            {priceOf(card.price, card)}
          </span>
        </div>
        <p className="text-muted-foreground text-xs">{details}</p>
        <p className="text-muted-foreground min-h-[1lh] text-xs">
          {card.oldPrice !== null && (
            <>
              <s className="tabular-nums">{priceOf(card.oldPrice, card)}</s>{' '}
              {m.catalogue_old_price()}
            </>
          )}
        </p>
        <div className="mt-auto flex gap-2 pt-1.5">
          <Button
            size="sm"
            className="flex-1"
            onClick={() => props.onPutOnPlan(card)}
          >
            {m.catalog_put_on_plan()}
          </Button>
          <Button asChild size="sm" variant="ghost" className="bg-accent">
            <a
              href={card.affiliateUrl}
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
            >
              {m.catalog_shop()}
              <span aria-hidden="true">↗</span>
            </a>
          </Button>
        </div>
      </div>
    </article>
  )
}
