import { Dialog, DialogContent, DialogTitle } from '#/components/ui/dialog'
import { useEditor } from '#/features/editor/state/EditorStoreProvider'
import { m } from '#/paraglide/messages'
import { useReturnFocus } from '../useReturnFocus'
import { ProductForm } from './ProductForm'

/** The product form in a dialog; open while the editor says which product it is for. */
export function ProductDialog() {
  const target = useEditor((state) => state.productEditor)
  const close = useEditor((state) => state.closeProductEditor)
  const returnFocus = useReturnFocus()
  return (
    <Dialog
      open={target !== null}
      onOpenChange={(isOpen) => !isOpen && close()}
    >
      {target && (
        <DialogContent
          closeLabel={m.product_close()}
          aria-describedby={undefined}
          {...returnFocus}
          className="sm:max-w-lg"
        >
          <DialogTitle>
            {target.productId === undefined
              ? m.product_title_new()
              : m.product_title_edit()}
          </DialogTitle>
          <ProductForm
            key={`${target.productId ?? ''}:${target.itemId ?? ''}`}
            target={target}
            onDone={close}
          />
        </DialogContent>
      )}
    </Dialog>
  )
}
