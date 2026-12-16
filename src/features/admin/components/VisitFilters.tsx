import { useId } from 'react'
import { Label } from '#/components/ui/label'
import { NativeSelect } from '#/components/ui/native-select'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import { GUEST_LOCALES } from '#/server/events/guestSteps'
import type { VisitFilter } from '../funnelView'

const DEVICES = ['all', 'phone', 'other'] as const
const DEVICE_NAMES: Record<(typeof DEVICES)[number], () => string> = {
  all: m.admin_funnel_device_all,
  phone: m.admin_funnel_device_phone,
  other: m.admin_funnel_device_other,
}

/** Device and page language of the visits the funnel counts. */
export function VisitFilters(props: {
  filter: VisitFilter
  onChange: (filter: VisitFilter) => void
}) {
  const id = useId()
  const { filter, onChange } = props
  const languages = new Intl.DisplayNames(getLocale(), { type: 'language' })
  return (
    <fieldset className="grid gap-3 sm:flex sm:flex-wrap sm:items-end">
      <legend className="sr-only">{m.admin_funnel_filters()}</legend>
      <div className="flex flex-col gap-1.5 sm:w-56">
        <Label htmlFor={`${id}-device`}>{m.admin_funnel_device()}</Label>
        <NativeSelect
          id={`${id}-device`}
          selectClassName="bg-card"
          value={filter.device}
          onChange={({ currentTarget: { value } }) =>
            onChange({
              ...filter,
              device: DEVICES.find((device) => device === value) ?? 'all',
            })
          }
        >
          {DEVICES.map((device) => (
            <option key={device} value={device}>
              {DEVICE_NAMES[device]()}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-1.5 sm:w-48">
        <Label htmlFor={`${id}-locale`}>{m.admin_funnel_locale()}</Label>
        <NativeSelect
          id={`${id}-locale`}
          selectClassName="bg-card"
          value={filter.locale}
          onChange={({ currentTarget: { value } }) =>
            onChange({
              ...filter,
              locale: GUEST_LOCALES.find((locale) => locale === value) ?? 'all',
            })
          }
        >
          <option value="all">{m.admin_funnel_locale_all()}</option>
          {GUEST_LOCALES.map((locale) => (
            <option key={locale} value={locale}>
              {languages.of(locale)}
            </option>
          ))}
        </NativeSelect>
      </div>
    </fieldset>
  )
}
