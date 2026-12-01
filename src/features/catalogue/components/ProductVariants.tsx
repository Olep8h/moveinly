import { useId } from 'react'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { priceOf } from '../cardText'
import { variantLabel } from '../productView'
import type { VariantView } from '../productRemote'

/** The variants of the product's group (colour or size, price, stock); choosing one shows it. */
export function ProductVariants(props: {
  variants: VariantView[]
  shownId: string
  onShow: (id: string) => void
}) {
  const headingId = useId()
  const { variants } = props
  if (variants.length < 2) return null
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-1">
      <h3 id={headingId} className="text-xs font-medium">
        {m.catalogue_variants_label()}
      </h3>
      <ul className="flex flex-col gap-1">
        {variants.map((variant) => {
          const isShown = variant.id === props.shownId
          return (
            <li key={variant.id}>
              <button
                type="button"
                aria-current={isShown ? 'true' : undefined}
                onClick={() => props.onShow(variant.id)}
                className={cn(
                  'hover:bg-accent focus-visible:ring-ring flex w-full items-baseline gap-2 rounded-lg border px-3 py-2 text-left text-sm outline-none focus-visible:ring-2',
                  isShown && 'border-primary bg-secondary',
                )}
              >
                <span className="min-w-0 flex-1 truncate">
                  {variantLabel(variant, variants)}
                </span>
                {!variant.available && (
                  <span className="text-muted-foreground text-xs">
                    {m.catalogue_not_in_stock()}
                  </span>
                )}
                <span className="tabular-nums">
                  {priceOf(variant.price, variant)}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
