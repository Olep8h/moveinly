import { useId } from 'react'
import { Button } from '#/components/ui/button'
import { Label } from '#/components/ui/label'
import { Textarea } from '#/components/ui/textarea'
import { productImageSrc } from '#/features/catalogue/productImage'
import { m } from '#/paraglide/messages'
import { useProductForm } from '../useProductForm'
import { CurrencySelect } from './CurrencySelect'
import { ProductLinkField } from './ProductLinkField'
import { ProductSizeFields } from './ProductSizeFields'
import { TextField } from './TextField'
import type { ProductEditorTarget } from '#/features/editor/state/editorStore'

/** The form of one product: its link, what the shop's page says about it, and the user's own corrections. */
export function ProductForm(props: {
  target: ProductEditorTarget
  onDone: () => void
}) {
  const form = useProductForm(props.target, props.onDone)
  const { values, setField, invalid } = form
  const noteId = useId()
  const photo = productImageSrc(values.imageUrl)

  return (
    <form
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        form.submit()
      }}
    >
      <p className="text-muted-foreground text-sm text-pretty">
        {m.product_intro()}
      </p>
      <ProductLinkField
        url={values.url}
        onChange={(value) => setField('url', value)}
        isInvalid={invalid.includes('url')}
        autoFocus={form.isNew}
        canLookUp={form.canLookUp}
        onLookUp={() => void form.lookUp()}
        lookupState={form.lookupState}
      />

      {photo !== null && (
        <img
          src={photo}
          alt=""
          // A picture from a shop outside the catalogue comes from the shop itself: it is not
          // told which page of ours shows it.
          referrerPolicy="no-referrer"
          className="bg-muted h-28 w-28 rounded-md border object-contain"
        />
      )}

      <TextField
        label={m.product_field_name()}
        testId="product-name"
        maxLength={200}
        value={values.name}
        error={invalid.includes('name') && m.product_invalid_name()}
        onChange={(value) => setField('name', value)}
      />

      <div className="grid grid-cols-[1fr_7rem] gap-2">
        <TextField
          label={m.product_field_price()}
          testId="product-price"
          inputMode="decimal"
          maxLength={20}
          value={values.price}
          error={invalid.includes('price') && m.product_invalid_price()}
          onChange={(value) => setField('price', value)}
        />
        <CurrencySelect
          value={values.currency}
          onChange={(value) => setField('currency', value)}
        />
      </div>

      <TextField
        label={m.product_field_store()}
        testId="product-store"
        maxLength={100}
        value={values.store}
        onChange={(value) => setField('store', value)}
      />

      <ProductSizeFields
        values={values}
        isInvalid={(['width', 'depth', 'height'] as const).some((field) =>
          invalid.includes(field),
        )}
        note={form.sizeNote}
        onChange={setField}
      />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={noteId}>{m.product_field_note()}</Label>
        <Textarea
          id={noteId}
          data-testid="product-note"
          rows={2}
          maxLength={1000}
          value={values.note}
          onChange={(event) => setField('note', event.currentTarget.value)}
        />
      </div>

      {form.hasFailed && (
        <p role="alert" className="text-destructive text-sm">
          {m.product_save_failed()}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={props.onDone}>
          {m.product_cancel()}
        </Button>
        <Button type="submit" data-testid="product-submit">
          {form.isNew ? m.product_add() : m.product_save()}
        </Button>
      </div>
    </form>
  )
}
