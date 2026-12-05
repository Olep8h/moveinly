import { Check } from 'lucide-react'
import { m } from '#/paraglide/messages'
import { useFirstSuccess } from './useFirstSuccess'

/**
 * A8: the project's first product, just added: a quiet note under the header's shopping list says
 * where it went, then goes (`animate-first-success`, 3 s). Read out politely.
 */
export function FirstProductNote() {
  const productId = useFirstSuccess('productId')
  return (
    <span
      role="status"
      className="pointer-events-none absolute top-full right-0 z-20 mt-1.5"
    >
      {productId && (
        <span
          data-testid="first-product-note"
          className="bg-card motion-safe:animate-first-success flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap shadow-sm"
        >
          <Check aria-hidden="true" className="text-primary size-3.5" />
          {m.editor_first_product_note()}
        </span>
      )}
    </span>
  )
}
