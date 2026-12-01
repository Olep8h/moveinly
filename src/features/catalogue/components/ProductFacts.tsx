import { materialName, paletteName } from '#/features/taste/names'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { statusText } from '../cardStatus'
import { mattressText, priceOf, seatsText, sizeText } from '../cardText'
import { styleMatchText } from '../productView'
import { STATUS_TEXT } from '../statusStyle'
import { RoomBar } from './RoomBar'
import type { CardStatus } from '../cardStatus'
import type { ProductDetailView } from '../productRemote'

const TAG =
  'bg-accent text-foreground inline-flex rounded-full px-2 py-0.5 text-xs'

/**
 * What the view says of the product shown: its size (with seats and the mattress), the price
 * and the shop's price before the sale, how it fits the place (the panel only), its colour and
 * material, and what matched the person's style.
 */
export function ProductFacts(props: {
  product: ProductDetailView
  status: CardStatus | null
}) {
  const { product, status } = props
  const facts = [sizeText(product), seatsText(product), mattressText(product)]
  const tags = [
    ...(product.tags.palette === null
      ? []
      : [paletteName(product.tags.palette)]),
    ...product.tags.materials.map(materialName),
  ]
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm tabular-nums">
        {facts.filter((fact) => fact !== null).join(' · ')}
      </p>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-lg font-semibold tabular-nums">
          {priceOf(product.price, product)}
        </span>
        {product.oldPrice !== null && (
          <span className="text-muted-foreground text-xs">
            <s className="tabular-nums">{priceOf(product.oldPrice, product)}</s>{' '}
            {m.catalogue_old_price()}
          </span>
        )}
        {!product.available && (
          <span className="text-muted-foreground text-xs">
            {m.catalogue_not_in_stock()}
          </span>
        )}
      </p>
      {status !== null && (
        <div>
          <p className={cn('text-xs font-medium', STATUS_TEXT[status.status])}>
            {statusText(status)}
          </p>
          <RoomBar status={status} />
        </div>
      )}
      {tags.length > 0 && (
        <ul
          aria-label={m.catalogue_tags_label()}
          className="flex flex-wrap gap-1.5"
        >
          {tags.map((tag) => (
            <li key={tag} className={TAG}>
              {tag}
            </li>
          ))}
        </ul>
      )}
      {product.styleMatch !== null && (
        <p className="text-primary text-xs font-medium">
          {styleMatchText(product.styleMatch)}
        </p>
      )}
    </div>
  )
}
