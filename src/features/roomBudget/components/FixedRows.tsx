import { ProductPhoto } from '#/features/catalogue/components/ProductPhoto'
import { formatPrice } from '#/features/products/price'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import type { FixedRowView } from '../proposalTypes'

/** The room's items that take nothing: already chosen (bought), locked, not in the catalogue. */
export function FixedRows({ rows }: { rows: FixedRowView[] }) {
  const locale = getLocale()
  if (rows.length === 0) return null
  return (
    <section className="flex flex-col gap-1 px-3 pb-3">
      <h3 className="text-muted-foreground px-2 pt-3 pb-1 text-xs font-semibold">
        {m.room_budget_not_in_proposal()}
      </h3>
      <ul className="flex flex-col">
        {rows.map((row, index) => (
          <li
            key={row.itemId}
            data-testid="room-budget-fixed"
            className="text-muted-foreground flex items-center gap-3 rounded-lg p-2 text-xs"
          >
            <ProductPhoto
              src={row.product?.imageUrl ?? null}
              index={index}
              className="w-14"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span>
                {row.role === 'chosen'
                  ? m.room_budget_already_chosen({ name: row.name })
                  : row.role === 'locked'
                    ? m.room_budget_locked({ name: row.name })
                    : row.name}
              </span>
              {row.product && (
                <span className="text-foreground truncate font-medium">
                  {row.product.name}
                </span>
              )}
              {row.role === 'not-in-catalogue' && (
                <span>{m.room_budget_not_in_catalogue()}</span>
              )}
              {row.product?.bought && (
                <span className="bg-secondary text-primary w-fit rounded-full px-2 py-0.5 font-medium">
                  {m.room_budget_bought()}
                </span>
              )}
            </div>
            {row.product?.price != null && row.product.currency !== null && (
              <span className="text-foreground font-medium tabular-nums">
                {formatPrice(row.product.price, row.product.currency, locale)}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
