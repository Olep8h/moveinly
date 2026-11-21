import { useId } from 'react'
import { Label } from '#/components/ui/label'
import { m } from '#/paraglide/messages'
import { CURRENCIES } from '../price'

/** The currency of a price. One read from a shop's page may be a currency the list does not offer: it is added. */
export function CurrencySelect(props: {
  value: string
  onChange: (currency: string) => void
}) {
  const selectId = useId()
  const currencies = CURRENCIES.some((code) => code === props.value)
    ? CURRENCIES
    : [...CURRENCIES, props.value]
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={selectId}>{m.product_field_currency()}</Label>
      <select
        id={selectId}
        data-testid="product-currency"
        value={props.value}
        className="border-input focus-visible:ring-ring/50 focus-visible:border-ring h-9 rounded-md border bg-transparent px-2 text-sm outline-none focus-visible:ring-[3px]"
        onChange={(event) => props.onChange(event.currentTarget.value)}
      >
        {currencies.map((code) => (
          <option key={code} value={code}>
            {code}
          </option>
        ))}
      </select>
    </div>
  )
}
