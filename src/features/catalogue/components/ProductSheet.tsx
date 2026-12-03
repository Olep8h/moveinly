import { useRef } from 'react'
import { Sheet, SheetContent, SheetTitle } from '#/components/ui/sheet'
import { m } from '#/paraglide/messages'
import { ProductView } from './ProductView'
import { ProductViewSkeleton } from './ProductViewSkeleton'
import { SignInInvite } from './SignInInvite'
import { SessionUnknown } from '#/features/account/components/SessionUnknown'
import type { CatalogPageState } from '../useCatalogPage'

/**
 * The product view of `/catalog`, a side sheet that lives in the address (`?product=`). Closing
 * it (Escape, its button, the overlay) is the page's to do: it also places the focus.
 */
export function ProductSheet({ page }: { page: CatalogPageState }) {
  const { productId } = page
  const headingRef = useRef<HTMLHeadingElement>(null)
  return (
    <Sheet
      open={productId !== undefined}
      onOpenChange={(isOpen) => {
        if (!isOpen) page.closeProduct()
      }}
    >
      <SheetContent
        side="right"
        closeLabel={m.catalogue_close()}
        aria-describedby={undefined}
        // The view focuses itself, then the product's name; closing focuses the row.
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        className="w-[min(32rem,100vw)] px-5 pt-12 pb-8 sm:max-w-none"
      >
        <SheetTitle className="sr-only">{m.catalog_product_label()}</SheetTitle>
        {productId !== undefined && page.ownerId !== null && (
          <ProductView
            productId={productId}
            ownerId={page.ownerId}
            onShowVariant={page.showVariant}
            action={{ label: m.catalog_put_on_plan(), run: page.putOnPlan }}
            headingRef={headingRef}
          />
        )}
        {/* A pasted link, while it is asked who is signed in: the view's shape, not a blank sheet. */}
        {productId !== undefined &&
          page.ownerId === null &&
          page.view === 'loading' && <ProductViewSkeleton />}
        {page.view === 'signed-out' && (
          <SignInInvite next={page.here} text={m.catalog_sign_in_text()} />
        )}
        {page.view === 'session-unknown' && <SessionUnknown />}
      </SheetContent>
    </Sheet>
  )
}
