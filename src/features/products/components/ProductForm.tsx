import { useId } from 'react'
import { Button } from '#/components/ui/button'
import { Label } from '#/components/ui/label'
import { Textarea } from '#/components/ui/textarea'
import { m } from '#/paraglide/messages'
import { CURRENCIES } from '../price'
import { useProductForm } from '../useProductForm'
import { TextField } from './TextField'
import type { ProductEditorTarget } from '#/features/editor/state/editorStore'
import type { LookupState } from '../useProductLookup'

const LOOKUP_TEXT: Partial<Record<LookupState, () => string>> = {
  loading: m.product_lookup_loading,
  found: m.product_lookup_found,
  partial: m.product_lookup_partial,
  'invalid-url': m.product_lookup_invalid,
  unreachable: m.product_lookup_unreachable,
  'nothing-found': m.product_lookup_nothing,
  'slow-down': m.product_lookup_slow_down,
}

/** The form of one product: its link, what the shop's page says about it, and the user's own corrections. */
export function ProductForm(props: {
  target: ProductEditorTarget
  onDone: () => void
}) {
  const form = useProductForm(props.target, props.onDone)
  const { values, setField, invalid } = form
  const currencyId = useId()
  const noteId = useId()
  const sizeId = useId()
  const urlErrorId = useId()
  const lookupText = LOOKUP_TEXT[form.lookupState]
  // A currency read from a shop's page may be one the list does not offer.
  const currencies = CURRENCIES.some((code) => code === values.currency)
    ? CURRENCIES
    : [...CURRENCIES, values.currency]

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
      <div className="flex flex-col gap-2">
        <div className="flex items-end gap-2">
          <TextField
            className="min-w-0 flex-1"
            label={m.product_field_url()}
            testId="product-url"
            inputMode="url"
            maxLength={2000}
            placeholder="https://"
            autoFocus={form.isNew}
            invalidBy={invalid.includes('url') ? urlErrorId : undefined}
            value={values.url}
            onChange={(value) => setField('url', value)}
          />
          <Button
            type="button"
            variant="secondary"
            disabled={!form.canLookUp}
            onClick={() => void form.lookUp()}
          >
            {m.product_lookup()}
          </Button>
        </div>
        {invalid.includes('url') && (
          <p id={urlErrorId} className="text-destructive text-xs">
            {m.product_invalid_url()}
          </p>
        )}
        <p
          role="status"
          data-testid="product-lookup-status"
          className="text-muted-foreground text-xs empty:hidden"
        >
          {lookupText?.()}
        </p>
      </div>

      {values.imageUrl !== '' && (
        <img
          src={values.imageUrl}
          alt=""
          // The shop is not told which page of ours shows its picture.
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
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={currencyId}>{m.product_field_currency()}</Label>
          <select
            id={currencyId}
            data-testid="product-currency"
            value={values.currency}
            className="border-input focus-visible:ring-ring/50 focus-visible:border-ring h-9 rounded-md border bg-transparent px-2 text-sm outline-none focus-visible:ring-[3px]"
            onChange={(event) =>
              setField('currency', event.currentTarget.value)
            }
          >
            {currencies.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </div>
      </div>

      <TextField
        label={m.product_field_store()}
        testId="product-store"
        maxLength={100}
        value={values.store}
        onChange={(value) => setField('store', value)}
      />

      <fieldset className="flex flex-col gap-1.5" aria-describedby={sizeId}>
        <legend className="mb-1.5 text-sm font-medium">
          {m.product_field_size()}
        </legend>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ['width', m.editor_field_width()],
              ['depth', m.editor_field_depth()],
              ['height', m.editor_field_height()],
            ] as const
          ).map(([field, label]) => (
            <TextField
              key={field}
              label={label}
              testId={`product-${field}`}
              inputMode="decimal"
              maxLength={12}
              value={values[field]}
              onChange={(value) => setField(field, value)}
            />
          ))}
        </div>
        <p id={sizeId} className="text-destructive text-xs empty:hidden">
          {(['width', 'depth', 'height'] as const).some((field) =>
            invalid.includes(field),
          ) && m.product_invalid_size()}
        </p>
      </fieldset>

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
