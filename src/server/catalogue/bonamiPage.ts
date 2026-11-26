// Sizes from a Bonami product page: the page carries its parameters as data,
// `"dimensions":[{"name":"Šířka","value":"262 cm"}, …]`. Only the whole product's width, depth
// and height (and its length, a side on the floor of a bed or a table) are taken; the depth of a
// part (the base of a corner sofa, the seat) is left out.
import { sizeOf } from './feedValues'
import type { PageSizes } from './store'

const SIDES: Record<string, keyof PageSizes> = {
  Šířka: 'width',
  Šírka: 'width',
  Hloubka: 'depth',
  Hĺbka: 'depth',
  Výška: 'height',
  Délka: 'length',
  Dĺžka: 'length',
}

/** How far after the start of the list its end is looked for: a page made to be slow gets no more. */
const MAX_LIST = 10_000

export function sizesFromBonamiPage(html: string): PageSizes | null {
  const start = html.indexOf('"dimensions":[')
  if (start < 0) return null
  // A second list may be another product's (a recommended one, a variant): which is this one's
  // is not known, so nothing is taken.
  if (html.indexOf('"dimensions":[', start + 1) >= 0) return null
  const from = start + '"dimensions":'.length
  const end = html.indexOf(']', from)
  if (end < 0 || end - from > MAX_LIST) return null
  let list: unknown
  try {
    list = JSON.parse(html.slice(from, end + 1))
  } catch {
    return null
  }
  if (!Array.isArray(list)) return null
  const sizes: PageSizes = {}
  const unclear = new Set<keyof PageSizes>()
  for (const item of list as unknown[]) {
    if (typeof item !== 'object' || item === null) continue
    const { name, value } = item as { name?: unknown; value?: unknown }
    if (typeof name !== 'string' || typeof value !== 'string') continue
    const side = SIDES[name.trim()] as keyof PageSizes | undefined
    const size = sizeOf(value)
    if (!side || size === undefined) continue
    // A side named twice with two values is left out.
    if (sizes[side] !== undefined && sizes[side] !== size) unclear.add(side)
    sizes[side] = size
  }
  for (const side of unclear) delete sizes[side]
  return Object.keys(sizes).length > 0 ? sizes : null
}
