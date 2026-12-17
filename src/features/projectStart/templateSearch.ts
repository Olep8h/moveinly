// The flat's size in the address of "From the size of your flat": what a person typed on the page
// `/cs/pudorys-bytu-online` before signing up comes with them through the account page's `next`,
// and nothing is kept on the device (owner, 2026-12-17). Pure.
import { LAYOUTS, parseFlatArea } from '#/domain'
import { layoutChoices } from './templateForm'
import type { Layout } from '#/domain'
import type { TemplateFields } from './templateForm'

export interface TemplateSearch {
  /** Square metres. */
  area?: number
  /** `2-kk`, `3-1`: a "+" in an address means a space. */
  layout?: string
}

const slugOf = (layout: Layout) => layout.replace('+', '-')

const layoutOf = (slug: unknown): Layout | undefined =>
  LAYOUTS.find((layout) => layout !== 'other' && slugOf(layout) === slug)

const areaOf = (value: unknown): number | undefined =>
  typeof value === 'string' || typeof value === 'number'
    ? (parseFlatArea(String(value)) ?? undefined)
    : undefined

/** What the address says of the flat; anything that is no area or no layout is dropped. */
export function templateSearchOf(
  search: Record<string, unknown>,
): TemplateSearch {
  const area = areaOf(search.area)
  const layout = layoutOf(search.layout)
  return {
    ...(area === undefined ? {} : { area }),
    ...(layout === undefined ? {} : { layout: slugOf(layout) }),
  }
}

/** The address of the form with the size filled in, as a path of this app. */
export function templatePath(typed: { area: string; layout: Layout }): string {
  const search = new URLSearchParams({ start: 'size' })
  const area = areaOf(typed.area)
  if (area !== undefined) search.set('area', String(area))
  if (typed.layout !== 'other') search.set('layout', slugOf(typed.layout))
  return `/projects/new?${search.toString()}`
}

/** The form's fields the address fills, as `locale` writes them. */
export function filledFields(
  search: TemplateSearch,
  locale: string,
): Partial<TemplateFields> {
  const layout = layoutOf(search.layout)
  return {
    ...(search.area === undefined
      ? {}
      : {
          area:
            locale === 'cs'
              ? String(search.area).replace('.', ',')
              : String(search.area),
        }),
    ...(layout === undefined || !layoutChoices(locale).includes(layout)
      ? {}
      : { layout }),
  }
}
