import { useRef } from 'react'
// Motion's `m` (the strict, lazy one), named apart from the messages' `m`.
import { m as animated } from 'motion/react'
import { ArrowLeft } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { MOTION } from '#/lib/motion'
import { ProductView } from './ProductView'
import type { CatalogueFinderState } from '../useCatalogueFinder'

/**
 * The panel's product step: a row's product over the list ("Back to the list" or Escape goes
 * back to the row), with "Choose" for the product shown and its ghost on the plan.
 */
export function FinderProductStep(props: {
  finder: CatalogueFinderState
  ownerId: string
  productId: string
}) {
  const { finder } = props
  const headingRef = useRef<HTMLHeadingElement>(null)
  return (
    <animated.div
      initial={{ x: 16, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: MOTION.base, ease: MOTION.enter }}
      data-wheel-scroll
      data-testid="finder-product-step"
      className="bg-card absolute inset-0 flex flex-col gap-3 overflow-y-auto px-5 pt-3 pb-6"
    >
      <Button
        variant="ghost"
        size="sm"
        className="-ml-2 self-start"
        onClick={finder.closeView}
      >
        <ArrowLeft aria-hidden="true" />
        {m.catalogue_back_to_list()}
      </Button>
      <ProductView
        productId={props.productId}
        ownerId={props.ownerId}
        onShowVariant={finder.showVariant}
        action={{ label: m.catalogue_choose(), run: finder.choose }}
        statusOf={finder.results.statusOf}
        onShown={finder.showGhost}
        headingRef={headingRef}
      />
    </animated.div>
  )
}
