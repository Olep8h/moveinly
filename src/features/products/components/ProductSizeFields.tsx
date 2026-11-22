import { useId } from 'react'
import { m } from '#/paraglide/messages'
import { TextField } from './TextField'
import type { ProductFormValues, SizeNote } from '../productForm'

type SizeField = 'width' | 'depth' | 'height'

const SOURCE_TEXT = {
  markup: m.product_size_from_markup,
  specification: m.product_size_from_specification,
  description: m.product_size_from_description,
}

function sizeNoteText(note: SizeNote): string {
  if (note === 'not-found') return m.product_size_not_found()
  const source = SOURCE_TEXT[note.source]()
  return note.isComplete ? source : `${source} ${m.product_size_partial()}`
}

/** The size the shop states for a product: width, depth and height in centimetres. */
export function ProductSizeFields(props: {
  values: Pick<ProductFormValues, SizeField>
  isInvalid: boolean
  /** What reading the shop's page gave: where the size was found, or that it was not. */
  note: SizeNote | null
  onChange: (field: SizeField, value: string) => void
}) {
  const errorId = useId()
  return (
    <fieldset className="flex flex-col gap-1.5" aria-describedby={errorId}>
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
            value={props.values[field]}
            onChange={(value) => props.onChange(field, value)}
          />
        ))}
      </div>
      {props.note !== null && (
        <p
          data-testid="product-size-note"
          className="text-muted-foreground text-xs text-pretty"
        >
          {sizeNoteText(props.note)}
        </p>
      )}
      <p id={errorId} className="text-destructive text-xs empty:hidden">
        {props.isInvalid && m.product_invalid_size()}
      </p>
    </fieldset>
  )
}
