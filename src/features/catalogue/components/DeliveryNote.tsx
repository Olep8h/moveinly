import { m } from '#/paraglide/messages'

/** Where the shops deliver: under the list, so nobody abroad is surprised at the till. */
export function DeliveryNote() {
  return (
    <p className="text-muted-foreground mx-2 mt-1 mb-2 text-xs">
      {m.catalogue_delivery()}
    </p>
  )
}
