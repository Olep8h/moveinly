import { useState } from 'react'
import {
  useEditor,
  useEditorStore,
} from '#/features/editor/state/EditorStoreProvider'
import { track } from '#/features/events/track'
import { getLocale } from '#/paraglide/runtime'
import { defaultCurrency } from './price'
import {
  emptyValues,
  inputOf,
  isWebAddress,
  sizeNoteOf,
  valuesOf,
  withLookup,
} from './productForm'
import { useProductLookup } from './useProductLookup'
import type { ProductEditorTarget } from '#/features/editor/state/editorStore'
import type { ProductField, ProductFormValues, SizeNote } from './productForm'

/**
 * Everything the product form does: the values being typed, reading a shop's page, and
 * saving to the plan. The component around it is markup only.
 */
export function useProductForm(
  target: ProductEditorTarget,
  onDone: () => void,
) {
  const store = useEditorStore()
  const addProduct = useEditor((state) => state.addProduct)
  const updateProduct = useEditor((state) => state.updateProduct)
  const lookup = useProductLookup()

  const [values, setValues] = useState<ProductFormValues>(() => {
    const { plan } = store.getState()
    const fallback = defaultCurrency(getLocale())
    const product = plan.products.find((entry) => entry.id === target.productId)
    if (product) return valuesOf(product, fallback)
    // A new product mostly costs what the last one did: in the same money.
    const currency = plan.products
      .filter((entry) => entry.currency)
      .at(-1)?.currency
    return emptyValues(currency ?? fallback)
  })
  const [invalid, setInvalid] = useState<ReadonlyArray<ProductField>>([])
  const [hasFailed, setHasFailed] = useState(false)
  // Said after a page was read, until the link or a size is changed by hand.
  const [sizeNote, setSizeNote] = useState<SizeNote | null>(null)

  const setField = (field: keyof ProductFormValues, value: string) => {
    setValues((current) => ({
      ...current,
      [field]: value,
      // The picture was read from the page of the old link: with another link it is another product's.
      ...(field === 'url' && value.trim() !== current.url.trim()
        ? {
            imageUrl: '',
            // So was the size, when it came from that page and was not typed over since.
            ...(typeof sizeNote === 'object' && sizeNote !== null
              ? { width: '', depth: '', height: '' }
              : {}),
          }
        : {}),
    }))
    setInvalid((current) => current.filter((entry) => entry !== field))
    setHasFailed(false)
    if (field === 'url') lookup.reset()
    if (['url', 'width', 'depth', 'height'].includes(field)) setSizeNote(null)
  }

  const canLookUp = isWebAddress(values.url) && lookup.state !== 'loading'
  const lookUp = async () => {
    if (!canLookUp) return
    const found = await lookup.look(values.url.trim())
    if (!found) return
    setValues((current) => withLookup(current, found))
    setSizeNote(sizeNoteOf(found))
    setInvalid([])
  }

  const submit = () => {
    const result = inputOf(values)
    if (!result.ok) {
      setInvalid(result.invalid)
      return
    }
    const isSaved =
      target.productId !== undefined
        ? updateProduct(target.productId, result.input)
        : addProduct(result.input, target.itemId) !== null
    if (!isSaved) return setHasFailed(true)
    // A new product with a shop's address: the funnel's "added by link".
    if (target.productId === undefined && result.input.url !== undefined)
      track('product_added_by_link')
    onDone()
  }

  return {
    values,
    setField,
    invalid,
    /** The plan would not take the product (it is full, or the item is gone). */
    hasFailed,
    isNew: target.productId === undefined,
    lookupState: lookup.state,
    sizeNote,
    canLookUp,
    lookUp,
    submit,
  }
}
