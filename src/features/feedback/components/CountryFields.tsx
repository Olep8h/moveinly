import { useMemo } from 'react'
import { Input } from '#/components/ui/input'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { MAX_SHOPS_LENGTH } from '#/server/feedback/schema'
import { countryOptions } from '../countries'
import { FieldLabel } from './FieldLabel'
import { FieldNote } from './FieldNote'
import type { FieldError } from '../draft'

/** A native select: 250 countries need the browser's own type-to-find and its phone picker. */
const SELECT =
  'border-input bg-card focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive h-10 w-full min-w-0 rounded-md border px-3 text-base shadow-xs outline-none focus-visible:ring-[3px] md:text-sm'

/** For the topic "No products or shops from my country": the country (required) and the shops (optional). */
export function CountryFields(props: {
  countryId: string
  shopsId: string
  country: string
  isPreselected: boolean
  onCountry: (code: string) => void
  countryError: FieldError | undefined
  shops: string
  onShops: (text: string) => void
  shopsError: FieldError | undefined
}) {
  const locale = getLocale()
  const options = useMemo(() => countryOptions(locale), [locale])
  const countryNoteId = `${props.countryId}-note`
  const shopsNoteId = `${props.shopsId}-note`
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-1.5">
        <FieldLabel
          htmlFor={props.countryId}
          text={m.feedback_country_label()}
          isRequired
        />
        <select
          id={props.countryId}
          required
          value={props.country}
          onChange={(event) => props.onCountry(event.currentTarget.value)}
          aria-invalid={props.countryError !== undefined || undefined}
          aria-describedby={countryNoteId}
          className={SELECT}
        >
          <option value="" disabled>
            {m.feedback_country_choose()}
          </option>
          {options.map((option) => (
            <option key={option.code} value={option.code}>
              {option.name}
            </option>
          ))}
        </select>
        <FieldNote
          id={countryNoteId}
          error={
            props.countryError === undefined
              ? null
              : m.feedback_country_missing()
          }
          hint={
            props.isPreselected
              ? m.feedback_country_hint()
              : m.feedback_country_hint_none()
          }
        />
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <FieldLabel
          htmlFor={props.shopsId}
          text={m.feedback_shops_label()}
          isRequired={false}
        />
        <Input
          id={props.shopsId}
          value={props.shops}
          placeholder={m.feedback_shops_placeholder()}
          autoComplete="off"
          onChange={(event) => props.onShops(event.currentTarget.value)}
          aria-invalid={props.shopsError !== undefined || undefined}
          aria-describedby={props.shopsError ? shopsNoteId : undefined}
          className="bg-card h-10"
        />
        <FieldNote
          id={shopsNoteId}
          error={
            props.shopsError === undefined
              ? null
              : m.feedback_too_long({
                  max: MAX_SHOPS_LENGTH,
                  count: props.shops.trim().length,
                })
          }
        />
      </div>
    </div>
  )
}
