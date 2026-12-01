import { useRef } from 'react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { isPartnerLink } from '../cardText'
import { shopName } from '../shopNames'
import { useProductView } from '../useProductView'
import { useShownProduct } from '../useShownProduct'
import { CatalogueError } from './CatalogueError'
import { ProductDescription } from './ProductDescription'
import { ProductFacts } from './ProductFacts'
import { ProductGallery } from './ProductGallery'
import { ProductVariants } from './ProductVariants'
import type { RefObject } from 'react'
import type { CardStatus } from '../cardStatus'
import type { CatalogueCardView } from '../remote'

export interface ProductViewProps {
  productId: string
  ownerId: string
  onShowVariant: (id: string) => void
  /** "Choose" (the panel) or "Put on a plan" (the page): takes the product shown. */
  action: { label: string; run: (card: CatalogueCardView) => void }
  /** The panel: how the product shown fits the place. */
  statusOf?: (card: CatalogueCardView) => CardStatus
  /** The panel: the product shown (its ghost), once it has come. */
  onShown?: (card: CatalogueCardView | null) => void
  headingRef: RefObject<HTMLHeadingElement | null>
}

/**
 * One catalogue product, the same on the page (a side sheet) and in the panel (a step): its
 * pictures, name and shop, the variants of its group, the facts, the description, the action
 * and the link to the shop. Showing a variant shows that product; the action takes it.
 */
export function ProductView(props: ProductViewProps) {
  const view = useProductView(props.ownerId, props.productId)
  const rootRef = useRef<HTMLDivElement>(null)
  const { detail } = view
  useShownProduct({
    rootRef,
    headingRef: props.headingRef,
    hasDetail: detail !== null,
    card: view.isSwitching ? null : view.card,
    failed: view.error !== null,
    onShown: props.onShown,
  })
  const card = view.card
  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      data-product-view=""
      aria-busy={view.isSwitching || undefined}
      className="flex flex-col gap-4 outline-none"
    >
      {detail === null || card === null ? (
        view.error !== null ? (
          <CatalogueError reason={view.error} onRetry={view.retry} />
        ) : (
          <div className="flex flex-col gap-3" aria-hidden="true">
            <div className="bg-accent mx-auto aspect-square w-full max-w-80 rounded-xl" />
            <div className="bg-accent h-5 w-3/4 rounded" />
            <div className="bg-accent h-4 w-1/3 rounded" />
          </div>
        )
      ) : (
        <>
          <ProductGallery
            key={`gallery:${detail.id}`}
            images={detail.images}
            name={detail.name}
          />
          <div className="flex flex-col gap-0.5">
            <h2
              ref={props.headingRef}
              tabIndex={-1}
              className="text-base font-semibold outline-none"
            >
              {detail.name}
            </h2>
            <p className="text-muted-foreground text-xs">
              {shopName(detail.shop)}
            </p>
          </div>
          <ProductVariants
            variants={view.variants}
            shownId={detail.id}
            onShow={props.onShowVariant}
          />
          <ProductFacts
            product={detail}
            status={props.statusOf?.(card) ?? null}
          />
          <ProductDescription
            key={`description:${detail.id}`}
            text={detail.description}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              disabled={view.isSwitching}
              onClick={() => props.action.run(card)}
            >
              {props.action.label}
            </Button>
            <a
              href={card.affiliateUrl}
              target="_blank"
              rel={
                isPartnerLink(card)
                  ? 'sponsored noopener noreferrer'
                  : 'noopener noreferrer'
              }
              className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-md px-1.5 py-1 text-sm outline-none focus-visible:ring-2"
            >
              {m.product_open_in_shop()}
              <span aria-hidden="true"> ↗</span>
              {isPartnerLink(card) && ` · ${m.product_partner_link()}`}
            </a>
          </div>
        </>
      )}
      {view.isPending && (
        <p role="status" className="sr-only">
          {m.catalogue_product_loading()}
        </p>
      )}
    </div>
  )
}
