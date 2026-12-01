import { X } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { MarketLine } from './MarketLine'
import type { Item } from '#/domain'
import type { CatalogueMarket } from '../catalogueQuery'

/**
 * The panel's title, the stand-in it looks for ("Sofa · 220 × 95 cm"), whose prices it shows
 * (changed on the account page) and closing.
 */
export function FinderHeader(props: {
  titleId: string
  item: Item
  /** Null while unknown, and for a guest (there is no account to keep a choice in). */
  market: CatalogueMarket | null
  /** This page: the account page comes back here. */
  here: string
  onClose: () => void
}) {
  const { item } = props
  const size = `${Math.round(item.width / 10)} × ${Math.round(item.depth / 10)} cm`
  return (
    <div className="flex items-start gap-2">
      <div className="flex min-w-0 flex-1 flex-col">
        <h2 id={props.titleId} className="text-base font-semibold">
          {m.catalogue_find()}
        </h2>
        <p className="text-muted-foreground truncate text-xs">
          {m.catalogue_place_of({ name: item.name, size })}
        </p>
        <MarketLine market={props.market} next={props.here} />
      </div>
      <Button
        variant="ghost"
        size="icon"
        aria-label={m.catalogue_close()}
        title={`${m.catalogue_close()} (Esc)`}
        onClick={props.onClose}
      >
        <X />
      </Button>
    </div>
  )
}
