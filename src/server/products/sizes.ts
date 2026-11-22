// The size of a product as its shop states it, in millimetres. Three places are read, the
// surest first: the product data the page carries for programs, the table of characteristics,
// and the description. A side the page is not clear about (two different values, a range, the
// size of the box) is left out: an empty field is better than a wrong one.
// Plain functions over text: the same reading serves a shop's page and a row of a product feed.

/** The largest size that is believed, in millimetres (the limit of the plan document). */
const MAX_SIZE = 100_000

export interface Sizes {
  width?: number
  depth?: number
  height?: number
}

/** Where sizes were read from. */
export type SizeSource = 'markup' | 'specification' | 'description'

export interface FoundSizes extends Sizes {
  source: SizeSource
}

type Json = Record<string, unknown>
const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Millimetres per unit, by UN/CEFACT code and by the way people write the unit. */
const UNITS: Record<string, number> = {
  mmt: 1,
  mm: 1,
  cmt: 10,
  cm: 10,
  mtr: 1000,
  m: 1000,
  inh: 25.4,
  in: 25.4,
  inch: 25.4,
  '"': 25.4,
  fot: 304.8,
  ft: 304.8,
}

function toMillimetres(amount: number, unit: unknown): number | undefined {
  const factor =
    typeof unit === 'string' ? UNITS[unit.trim().toLowerCase()] : undefined
  if (factor === undefined || !Number.isFinite(amount)) return undefined
  const size = Math.round(amount * factor)
  return size > 0 && size <= MAX_SIZE ? size : undefined
}

/** A size from schema.org: a QuantitativeValue, or text like "83 cm". Without a unit there is no size. */
export function millimetres(value: unknown): number | undefined {
  if (isObject(value))
    return toMillimetres(
      Number(String(value.value).replace(',', '.')),
      value.unitCode ?? value.unitText,
    )
  if (typeof value !== 'string') return undefined
  const match = /^\s*(\d+(?:[.,]\d+)?)\s*([a-z"]+)\s*$/i.exec(value)
  return match
    ? toMillimetres(Number(match[1].replace(',', '.')), match[2])
    : undefined
}

type Side = 'width' | 'depth' | 'height' | 'length'

/** The names shops give the sides of a product, in Czech, Slovak, English and German. */
const LABELS: Record<string, Side> = {
  šířka: 'width',
  šírka: 'width',
  width: 'width',
  breite: 'width',
  hloubka: 'depth',
  hĺbka: 'depth',
  depth: 'depth',
  tiefe: 'depth',
  výška: 'height',
  height: 'height',
  höhe: 'height',
  délka: 'length',
  dĺžka: 'length',
  length: 'length',
  länge: 'length',
}
const LABEL_WORDS = Object.keys(LABELS).join('|')
const UNIT_WORDS = 'mm|cm|m|in|inch|"'

/** Values found for each side; a side read twice with different values, or unreadable, is unsure. */
class Readings {
  private found = new Map<Side, number>()
  private unsure = new Set<Side>()

  add(side: Side, value: number | undefined) {
    if (value === undefined) return
    const known = this.found.get(side)
    if (known !== undefined && known !== value) this.unsure.add(side)
    else this.found.set(side, value)
  }

  doubt(side: Side) {
    this.unsure.add(side)
  }

  private get(side: Side): number | undefined {
    return this.unsure.has(side) ? undefined : this.found.get(side)
  }

  /** Sides nothing can be said about although the source spoke of them. */
  unsureSides(): Set<keyof Sizes> {
    const sides = new Set<keyof Sizes>()
    for (const side of this.unsure)
      if (side === 'length') {
        // A doubtful length could have been the width or the depth.
        if (this.get('width') === undefined) sides.add('width')
        if (this.get('depth') === undefined) sides.add('depth')
      } else sides.add(side)
    return sides
  }

  /**
   * Width, depth and height. A "length" is the longer side of the footprint under another
   * name: the width when no width is given (a shelf), else the depth (a bed).
   */
  sizes(): Sizes {
    let width = this.get('width')
    let depth = this.get('depth')
    const height = this.get('height')
    const length = this.get('length')
    // Not where the page was unsure about the side the length would stand in for.
    if (length !== undefined) {
      if (width === undefined && !this.unsure.has('width')) width = length
      else if (
        width !== undefined &&
        depth === undefined &&
        !this.unsure.has('depth')
      )
        depth = length
    }
    return {
      ...(width === undefined ? {} : { width }),
      ...(depth === undefined ? {} : { depth }),
      ...(height === undefined ? {} : { height }),
    }
  }
}

/** A label with nothing after it but a unit: "Šířka", "Width (cm)", "Hloubka [mm]", "Height, cm". */
const WHOLE_LABEL = new RegExp(
  `^\\s*(?:celková|overall|total|product)?\\s*(${LABEL_WORDS})\\s*(?:výrobku|produktu)?\\s*(?:[([,]?\\s*(?:v\\s+|in\\s+)?(${UNIT_WORDS})\\s*[)\\]]?)?\\s*:?\\s*$`,
  'i',
)

/** Sizes from a product's `additionalProperty` in JSON-LD: a list of named values. */
export function sizesFromProperties(properties: unknown): Sizes {
  const readings = new Readings()
  for (const entry of Array.isArray(properties)
    ? properties.slice(0, 200)
    : []) {
    if (!isObject(entry) || typeof entry.name !== 'string') continue
    const label = WHOLE_LABEL.exec(entry.name.slice(0, 80))
    if (!label) continue
    const side = LABELS[label[1].toLowerCase()]
    const unit = entry.unitCode ?? entry.unitText ?? label[2]
    const value =
      typeof entry.value === 'number' ||
      (typeof entry.value === 'string' &&
        /^\s*\d+(?:[.,]\d+)?\s*$/.test(entry.value))
        ? toMillimetres(Number(String(entry.value).replace(',', '.')), unit)
        : millimetres(entry.value)
    if (value === undefined) readings.doubt(side)
    else readings.add(side, value)
  }
  return readings.sizes()
}

// --- The table of characteristics ---

const PREFIXES = 'Celková|Overall|Total|Product'
/**
 * Labels as a shop writes them at the start of a cell: with a capital letter, or after a word
 * that says the whole product is meant ("Overall height").
 */
const CELL_LABEL = new RegExp(
  `(?:${Object.keys(LABELS)
    .map((label) => label[0].toUpperCase() + label.slice(1))
    .join('|')})|(?:${PREFIXES})\\s+(?:${LABEL_WORDS})`,
  'g',
)
/** No more label occurrences than this are looked at on one page. */
const MAX_OCCURRENCES = 300
/** What may stand before a label: the end of a tag, a quote, or the comma after the previous value. */
const BEFORE_LABEL = /(?:>|"|,|;|^)\s*$/
/** After the label: nothing, or what says it is about the product, then maybe the unit. */
const AFTER_LABEL = new RegExp(
  `^(?:\\s+(?:výrobku|produktu))?(?:\\s*[([,]?\\s*(?:v\\s+|in\\s+)?(${UNIT_WORDS})\\s*[)\\]])?`,
  'i',
)
/** Between a label and its value: a colon, space, a few tags, or the key of a value in page data. */
const SEPARATOR =
  /^(?:\s|:|=|&nbsp;|\u00a0|<[^<>]{0,300}>|\\?"\s*,\s*\\?"(?:value|measure)\\?"\s*:\s*\\?")*/
const NUMBER = /^(\d{1,5}(?:[.,]\d{1,2})?)/
/** After the number: its unit, maybe in a tag of its own. */
const UNIT_AFTER = new RegExp(
  `^(?:\\s|&nbsp;|\\u00a0|<[^<>]{0,120}>)*(${UNIT_WORDS})(?![a-z0-9])`,
  'i',
)
/** A number that goes on: a range ("74-92"), another size ("184/250", "120x60"). */
const GOES_ON = /^\s*(?:[-–/x×]|až|to)\s*\d/i
/** Words that say a size is of the package, not of the product. */
const PACKAGE = /balen|bal[ií]k|packag|nesložen|karton|verpack|\bobal/i

/** Words of a row about the product in another state: a sofa bed pulled out, a table extended. */
const OTHER_STATE =
  /rozlož|roztaž|unfold|extended|pulled out|ausgezogen|ausgeklappt/i
/** Words of a row that gives the size of the whole product. */
const WHOLE = /rozm[ěe]r|dimension|size|velikost|maße|abmessung/i

/**
 * True when the label at `at` is about something other than the product itself: it sits in a
 * row or a list about the package, or in a table row headed by a part ("Plocha na spaní").
 */
function isAboutSomethingElse(html: string, at: number): boolean {
  const before = html.slice(Math.max(0, at - 300), at)
  const row = before.lastIndexOf('<tr')
  // Outside a table: the lines just above the label.
  if (row === -1) return PACKAGE.test(before.slice(-250))
  // In a table only the label's own row counts.
  const inRow = before.slice(row)
  if (PACKAGE.test(inRow)) return true
  const heading = inRow
    .replace(/^<tr[^>]*>?/, '')
    .replace(/<[^<>]*>/g, ' ')
    .trim()
  // A row with a heading of its own before the label: sizes only when it says they are sizes.
  return heading !== '' && (!WHOLE.test(heading) || OTHER_STATE.test(heading))
}

/**
 * Sizes from the markup of a page: a table or a list of characteristics ("Šířka | 180 cm"),
 * sizes written in one cell ("Šířka: 120 cm, Výška: 200 cm"), or name and value pairs in the
 * page's own data. Labels of something else ("Výška sedáku", "Šířka balení") are not read.
 */
export function sizesFromSpecification(html: string): Sizes {
  return readSpecification(html).sizes()
}

function readSpecification(html: string): Readings {
  const readings = new Readings()
  CELL_LABEL.lastIndex = 0
  for (let count = 0; count < MAX_OCCURRENCES; count++) {
    const found = CELL_LABEL.exec(html)
    if (!found) break
    const at = found.index
    if (!BEFORE_LABEL.test(html.slice(Math.max(0, at - 24), at))) continue
    const word = found[0].slice(found[0].search(/\S+$/))
    const side = LABELS[word.toLowerCase()]
    let rest = html.slice(at + found[0].length, at + found[0].length + 700)
    const after = AFTER_LABEL.exec(rest)
    const labelUnit = after?.[1]
    rest = rest.slice(after?.[0].length ?? 0)
    // A letter here means the label goes on: "Výška sedáku", "Hloubka pračky by měla…".
    const separator = SEPARATOR.exec(rest)?.[0] ?? ''
    if (separator === '' && !/^\d/.test(rest)) continue
    rest = rest.slice(separator.length)
    const number = NUMBER.exec(rest)
    if (!number) continue
    if (isAboutSomethingElse(html, at)) continue
    rest = rest.slice(number[0].length)
    const unit = UNIT_AFTER.exec(rest)
    const afterValue = rest.slice(unit?.[0].length ?? 0)
    if (GOES_ON.test(rest) || GOES_ON.test(afterValue)) {
      readings.doubt(side)
      continue
    }
    const value = toMillimetres(
      Number(number[1].replace(',', '.')),
      unit?.[1] ?? labelUnit,
    )
    // A number without a unit anywhere is not a size: nothing is known about this side from it.
    if (value !== undefined) readings.add(side, value)
  }
  return readings
}

// --- The description ---

const TEXT_LABEL = new RegExp(
  `(?:^|[\\s,;(>])(${LABEL_WORDS})\\s*:?\\s*(\\d{1,5}(?:[.,]\\d{1,2})?)\\s*(${UNIT_WORDS})(?![a-z0-9])(\\s*(?:[-–/x×]|až|to)\\s*\\d)?`,
  'gi',
)
const NUMBER_TEXT = '(\\d{1,5}(?:[.,]\\d{1,2})?)'
const TIMES = '\\s*[x×]\\s*'
const LETTER = '([ŠVHDWLBT])'
const ORDER = `\\(?\\s*${LETTER}${TIMES}${LETTER}${TIMES}${LETTER}\\s*\\)?`
const TRIPLE = `${NUMBER_TEXT}${TIMES}${NUMBER_TEXT}${TIMES}${NUMBER_TEXT}\\s*(mm|cm|m)(?![a-z0-9])`
/** "(Š x V x H): 120 x 200 x 58 cm", or the letters after the numbers. */
const ORDER_FIRST = new RegExp(`${ORDER}\\s*:?\\s*${TRIPLE}`, 'gi')
const ORDER_LAST = new RegExp(`${TRIPLE}\\s*${ORDER}`, 'gi')

/** Which side each letter of "Š x V x H" means; null when the letters do not say. */
function sidesOf(letters: string[]): Side[] | null {
  const upper = letters.map((letter) => letter.toUpperCase())
  const table: Record<string, Side> | null =
    upper.includes('Š') || upper.includes('V')
      ? // Czech and Slovak: šířka, výška, hloubka, délka.
        { Š: 'width', V: 'height', H: 'depth', D: 'length' }
      : upper.includes('B') || upper.includes('T')
        ? // German: Breite, Tiefe, Höhe, Länge.
          { B: 'width', T: 'depth', H: 'height', L: 'length' }
        : upper.includes('W')
          ? { W: 'width', D: 'depth', H: 'height', L: 'length' }
          : null
  if (!table) return null
  const sides = upper.map((letter) => table[letter] as Side | undefined)
  return sides.every((side) => side !== undefined) &&
    new Set(sides).size === sides.length
    ? sides
    : null
}

/**
 * Sizes from running text: "šířka 218 cm, hloubka 102 cm", or three numbers with the letters
 * that say which is which ("120 x 200 x 58 cm (Š x V x H)"). Three bare numbers are not read:
 * shops write them in different orders.
 */
export function sizesFromText(text: string): Sizes {
  return readText(text).sizes()
}

function readText(text: string): Readings {
  const readings = new Readings()
  const source = text.slice(0, 5000)
  for (const match of source.matchAll(TEXT_LABEL)) {
    const side = LABELS[match[1].toLowerCase()]
    // The fourth group is there only when the number goes on (a range, another size).
    const [, , , , goesOn] = match as Array<string | undefined>
    if (goesOn !== undefined) readings.doubt(side)
    else
      readings.add(
        side,
        toMillimetres(Number(match[2].replace(',', '.')), match[3]),
      )
  }
  const triple = (letters: string[], numbers: string[], unit: string) => {
    const sides = sidesOf(letters)
    if (!sides) return
    sides.forEach((side, index) =>
      readings.add(
        side,
        toMillimetres(Number(numbers[index].replace(',', '.')), unit),
      ),
    )
  }
  for (const match of source.matchAll(ORDER_FIRST))
    triple(match.slice(1, 4), match.slice(4, 7), match[7])
  for (const match of source.matchAll(ORDER_LAST))
    triple(match.slice(5, 8), match.slice(1, 4), match[4])
  return readings
}

/**
 * The size of the product on a page, with where it was read. `product` is the page's JSON-LD
 * Product, `texts` its descriptions (from the markup and the tags for link previews).
 * A later source only fills a side an earlier one said nothing about: where a surer source
 * was unsure, the side stays empty. Null when no side could be read.
 */
export function findSizes(page: {
  product?: Json | undefined
  html: string
  texts: ReadonlyArray<string | undefined>
}): FoundSizes | null {
  const markup: Sizes = {
    ...sizesFromProperties(page.product?.additionalProperty),
    ...definedOnly({
      width: millimetres(page.product?.width),
      depth: millimetres(page.product?.depth),
      height: millimetres(page.product?.height),
    }),
  }
  // The product data gives all three sides: the page itself need not be searched.
  if (Object.keys(markup).length === 3) return { ...markup, source: 'markup' }

  const specification = readSpecification(page.html)
  const fromText = readText(page.texts.filter(Boolean).join(' \n '))
  const sizes: Sizes = { ...markup }
  let source: SizeSource | null =
    Object.keys(markup).length > 0 ? 'markup' : null
  const unsure = new Set<keyof Sizes>()
  for (const [name, readings] of [
    ['specification', specification],
    ['description', fromText],
  ] as const) {
    const found = readings.sizes()
    for (const side of ['width', 'depth', 'height'] as const) {
      if (sizes[side] !== undefined || unsure.has(side)) continue
      const value = found[side]
      if (value === undefined) continue
      sizes[side] = value
      source ??= name
    }
    for (const side of readings.unsureSides()) unsure.add(side)
  }
  return source === null ? null : { ...sizes, source }
}

function definedOnly(sizes: Sizes): Sizes {
  return Object.fromEntries(
    Object.entries(sizes).filter(([, value]) => value !== undefined),
  )
}
