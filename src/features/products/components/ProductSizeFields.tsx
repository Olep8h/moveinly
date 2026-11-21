import { useId } from 'react'
import { m } from '#/paraglide/messages'
import { TextField } from './TextField'
import type { ProductFormValues } from '../productForm'

type SizeField = 'width' | 'depth' | 'height'

/** The size the shop states for a product: width, depth and height in centimetres. */
export function ProductSizeFields(props: {
  values: Pick<ProductFormValues, SizeField>
  isInvalid: boolean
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
      <p id={errorId} className="text-destructive text-xs empty:hidden">
        {props.isInvalid && m.product_invalid_size()}
      </p>
    </fieldset>
  )
}
