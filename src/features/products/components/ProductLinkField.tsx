import { useId } from 'react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { TextField } from './TextField'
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

/** The link to the product in the shop, with the button that reads the shop's page and what came of it. */
export function ProductLinkField(props: {
  url: string
  onChange: (url: string) => void
  isInvalid: boolean
  autoFocus: boolean
  canLookUp: boolean
  onLookUp: () => void
  lookupState: LookupState
}) {
  const errorId = useId()
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-end gap-2">
        <TextField
          className="min-w-0 flex-1"
          label={m.product_field_url()}
          testId="product-url"
          inputMode="url"
          maxLength={2000}
          placeholder="https://"
          autoFocus={props.autoFocus}
          invalidBy={props.isInvalid ? errorId : undefined}
          value={props.url}
          onChange={props.onChange}
        />
        <Button
          type="button"
          variant="secondary"
          disabled={!props.canLookUp}
          onClick={props.onLookUp}
        >
          {m.product_lookup()}
        </Button>
      </div>
      {props.isInvalid && (
        <p id={errorId} className="text-destructive text-xs">
          {m.product_invalid_url()}
        </p>
      )}
      <p
        role="status"
        data-testid="product-lookup-status"
        className="text-muted-foreground text-xs empty:hidden"
      >
        {LOOKUP_TEXT[props.lookupState]?.()}
      </p>
    </div>
  )
}
