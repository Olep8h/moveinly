// The size of a product as its shop states it, in millimetres. Three places are read, the
// surest first: the product data the page carries for programs, the table of characteristics,
// and the description. The first that gives a side is the answer: sources are not mixed.
// A side the page is not clear about (two different values, a range, the size of the box, a
// part of the product) is left out: an empty field is better than a wrong one.
// Plain functions over text: the same reading serves a shop's page and a row of a product feed.
// Every pattern here is bounded: a page made to be slow to read gets no room for it.

/** The smallest and the largest side that is believed, in millimetres: what furniture has. */
const MIN_SIZE = 10
const MAX_SIZE = 10_000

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
  inches: 25.4,
  '"': 25.4,
  '″': 25.4,
  fot: 304.8,
  ft: 304.8,
}

/**
 * A number as a shop writes it, with a point or a comma. "1.200" is not read: it is one and a
 * fifth in one country and twelve hundred in another.
 */
function amountOf(text: string): number {
  const plain = text.trim()
  if (!/^\d{1,5}(?:[.,]\d{1,2})?$/.test(plain)) return Number.NaN
  return Number(plain.replace(',', '.'))
}

function toMillimetres(amount: number, unit: unknown): number | undefined {
  const factor =
    typeof unit === 'string' ? UNITS[unit.trim().toLowerCase()] : undefined
  if (factor === undefined || !Number.isFinite(amount)) return undefined
  const size = Math.round(amount * factor)
  return size >= MIN_SIZE && size <= MAX_SIZE ? size : undefined
}

/** A size from schema.org: a QuantitativeValue, or text like "83 cm". Without a unit there is no size. */
export function millimetres(value: unknown): number | undefined {
  if (isObject(value)) {
    const amount = value.value
    return typeof amount === 'number' || typeof amount === 'string'
      ? toMillimetres(
          typeof amount === 'number' ? amount : amountOf(amount),
          value.unitCode ?? value.unitText,
        )
      : undefined
  }
  if (typeof value !== 'string') return undefined
  const match = /^\s{0,5}(\d[\d.,]{0,8})\s{0,5}([a-z"″]{1,6})\s{0,5}$/i.exec(
    value.slice(0, 40),
  )
  return match ? toMillimetres(amountOf(match[1]), match[2]) : undefined
}

type Side = 'width' | 'depth' | 'height' | 'length'
const SIDES = ['width', 'depth', 'height'] as const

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
/** Units as they stand beside a number on a page. A bare quote or "in" is not one: both are too often something else. */
const UNIT_WORDS = 'mm|cm|m|inch|inches|″'
/** What may not follow a unit: "cm" in "cmx", "m" in "m²". */
const UNIT_END = '(?![a-z0-9²³])'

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

  /** A value from a surer place of the same source: it stands, whatever else was read. */
  settle(side: Side, value: number) {
    this.unsure.delete(side)
    this.found.set(side, value)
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
   * Width, depth and height, without the sides in `blocked` (a surer source was unsure about
   * them). A "length" is the longer side of the footprint under another name: the width when
   * no width is given (a shelf), else the depth (a bed).
   */
  sizes(blocked: ReadonlySet<keyof Sizes> = new Set()): Sizes {
    const isOpen = (side: keyof Sizes) =>
      !this.unsure.has(side) && !blocked.has(side)
    let width = isOpen('width') ? this.get('width') : undefined
    let depth = isOpen('depth') ? this.get('depth') : undefined
    const height = isOpen('height') ? this.get('height') : undefined
    const length = this.get('length')
    if (length !== undefined) {
      if (width === undefined) {
        if (isOpen('width')) width = length
      } else if (depth === undefined && isOpen('depth')) depth = length
    }
    return {
      ...(width === undefined ? {} : { width }),
      ...(depth === undefined ? {} : { depth }),
      ...(height === undefined ? {} : { height }),
    }
  }
}

/** Text with every run of space, of any kind, as one space. */
function spaced(text: string): string {
  return text.replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ')
}

/**
 * Running text with single spaces, keeping a line break where a line ends: a line ("Materiál:
 * lamino", then "Rozměry: …") is a clause of its own. A break after a colon joins the label to
 * its value on the next line.
 */
function spacedLines(text: string): string {
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n\s*/g, '\n')
    .replace(/:\n/g, ': ')
}

/** The text of a piece of markup: tags out, spaces single. */
function textOf(markup: string): string {
  return spaced(markup.replace(/<[^<>]*>?/g, ' ')).trim()
}

// --- What a heading is about ---

/** Words that say a size is of the package, not of the product. */
const PACKAGE =
  /balen|bal[ií]k|packag|nesložen|karton|carton|verpack|\bobal|shipping|přepravn|prepravn|krabic|škatu|\bbox\b|\bpaket|\bkolli/i
/** Words about the product in another state: a sofa bed pulled out, a table extended. */
const OTHER_STATE =
  /rozlož|roztaž|unfold|extended|pulled out|ausgezogen|ausgeklappt/i
/** Words a heading over the size of the whole product is made of; any other word makes it a heading over something else. */
const GENERAL_WORD =
  /^(?:rozm[ěe]r\p{L}*|v[ýy]robk\p{L}*|produkt\p{L}*|products?|zbo[žz][íi]|tovar\p{L}*|celkov\p{L}*|vn[ěe]j[šs]\p{L}*|dimensions?|sizes?|measurements?|parametr\p{L}*|parameters?|technick\p{L}*|technical|specifi\p{L}*|[úu]daj\p{L}*|data|vlastnost\p{L}*|detail\p{L}*|popis\p{L}*|description|informac\p{L}*|information|info|hmotnost|weight|v[áa]ha|and|of|the|po|slo[žz]en[íi]|sestaven[íi]|mont[áa][žz]i?|assembled|overall|ma[ßs]e|abmessungen|technische|daten|hlavn[íi]|z[áa]kladn[íi]|general|main|basic|key|features|charakteristik\p{L}*|m[íi]ry|velikost\p{L}*|all|v[šs]echny|dal[šs][íi]|more)$/u
const LABEL_OR_UNIT = new RegExp(`^(?:${LABEL_WORDS}|mm|cm|inch|inches)$`)

/**
 * True when a heading (of a section, of a table row, the words before a colon) may stand over
 * the size of the product itself: "Rozměry", "Technické parametry", "Product dimensions".
 * "Rozměry balení", "Sedák", "Plocha na spaní", "Reviews" may not.
 */
function isAboutProduct(text: string, raw = text): boolean {
  if (PACKAGE.test(raw) || OTHER_STATE.test(text)) return false
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? []
  return words.every(
    (word) =>
      word.length === 1 || LABEL_OR_UNIT.test(word) || GENERAL_WORD.test(word),
  )
}

// --- The product data ---

/** A label with nothing after it but a unit: "Šířka", "Width (cm)", "Hloubka [mm]", "Height, cm". */
const WHOLE_LABEL = new RegExp(
  `^(?:(?:celková|overall|total|product) )?(${LABEL_WORDS})(?: (?:výrobku|produktu))?(?: ?[([,]? ?(?:v |in )?(${UNIT_WORDS}) ?[)\\]]?)? ?:?$`,
  'i',
)

function readProperties(properties: unknown): Readings {
  const readings = new Readings()
  for (const entry of Array.isArray(properties)
    ? properties.slice(0, 200)
    : []) {
    if (!isObject(entry) || typeof entry.name !== 'string') continue
    const label = WHOLE_LABEL.exec(spaced(entry.name.slice(0, 80)).trim())
    if (!label) continue
    const side = LABELS[label[1].toLowerCase()]
    const unit = entry.unitCode ?? entry.unitText ?? label[2]
    const { value } = entry
    const size =
      typeof value === 'number'
        ? toMillimetres(value, unit)
        : typeof value === 'string' && /^\s{0,5}[\d.,]{1,9}\s{0,5}$/.test(value)
          ? toMillimetres(amountOf(value), unit)
          : millimetres(value)
    if (size === undefined) readings.doubt(side)
    else readings.add(side, size)
  }
  return readings
}

/** Sizes from a product's `additionalProperty` in JSON-LD: a list of named values. */
export function sizesFromProperties(properties: unknown): Sizes {
  return readProperties(properties).sizes()
}

/** What the page's product data says: its `width`, `depth` and `height`, and its named properties. */
function readMarkup(product: Json | undefined): Readings {
  const readings = readProperties(product?.additionalProperty)
  for (const side of SIDES) {
    const stated = product?.[side]
    if (stated === undefined || stated === null) continue
    const size = millimetres(stated)
    // Stated, but not as one size ("74-92 cm"): nothing is known about this side.
    if (size === undefined) readings.doubt(side)
    // The product's own field is the shop's word; a property of the same name beside it is
    // often the same size less rounded ("59 cm" and "59.8 cm").
    else readings.settle(side, size)
  }
  return readings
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
    .join('|')})|(?:${PREFIXES}) (?:${LABEL_WORDS})`,
  'g',
)
/** No more words that look like labels than this are looked at on one page, and no more of them read. */
const MAX_OCCURRENCES = 5000
const MAX_CANDIDATES = 150
/** What may stand before a label: the end of a tag, a quote, or the comma after the previous value. */
const BEFORE_LABEL = /(?:>|"|,|;|^)\s{0,20}$/
/** After the label: nothing, or what says it is about the product, then maybe the unit. */
const AFTER_LABEL = new RegExp(
  `^(?: (?:výrobku|produktu))?(?: ?[([,]? ?(?:v |in )?(${UNIT_WORDS}) ?[)\\]])?`,
  'i',
)
/** Between a label and its value: a colon, space, a few tags, or the key of a value in page data. */
const SEPARATOR =
  /^(?: |:|=|<[^<>]{0,300}>|\\?" ?, ?\\?"(?:value|measure)\\?" ?: ?\\?")*/
const NUMBER = /^\d{1,5}(?:[.,]\d{1,2})?/
/** After the number: its unit, maybe in a tag of its own. */
const UNIT_AFTER = new RegExp(
  `^(?: |<[^<>]{0,120}>){0,4}(${UNIT_WORDS})${UNIT_END}`,
  'i',
)
/**
 * A value that is not one value: a range ("74-92", "74 cm - 92 cm"), a tolerance, several
 * sizes ("184/250", "2 x 90", "80, 90"), a second value in brackets ("(max. 92 cm)") or in the
 * next cell (a column per variant), digits in groups ("1 200").
 */
const GOES_ON =
  /^ ?(?:(?:[-–/x×+±,;]|\+\/-|až|to|do) ?)?\d|^ ?\([^)]{0,30}\d|^[.,]\d/i

/** A heading above the place `at`: the nearest one that ends before it, no further than this back. */
const HEADING_REACH = 1500
const TAG = /<([a-z][a-z0-9]*)\b([^<>]{0,400})>([^<]{0,80})/gi

function headingAbove(
  html: string,
  at: number,
): { text: string; raw: string } | null {
  const above = html.slice(Math.max(0, at - HEADING_REACH), at)
  let best: { text: string; raw: string; index: number } | null = null
  const offer = (index: number, raw: string) => {
    const text = textOf(raw)
    if (text !== '' && (best === null || index > best.index))
      best = { text: text.slice(0, 120), raw: raw.slice(0, 600), index }
  }
  // Headings proper, and things a shop styles as one (class "…title", "…heading").
  for (const tag of above.matchAll(TAG)) {
    const name = tag[1].toLowerCase()
    const start = tag.index
    if (/^(?:h[2-6]|caption|legend|summary|thead)$/.test(name)) {
      const end = above.indexOf(`</${name}`, start)
      // Not closed above the label: the label is inside it, and it is no heading over it.
      if (end !== -1 && end - start <= 600)
        offer(start, above.slice(start, end))
    } else if (
      name !== 'h1' &&
      /\bclass\s{0,3}=\s{0,3}["'][^"']{0,300}(?:title|heading)/i.test(tag[2]) &&
      tag[3].trim() !== ''
    )
      offer(start, tag[0])
  }
  // A table row with one cell that says something: a heading over the rows after it.
  let from = 0
  for (;;) {
    const start = above.indexOf('<tr', from)
    if (start === -1) break
    const end = above.indexOf('</tr', start)
    if (end === -1) break
    from = end + 1
    const cells = above
      .slice(start, end)
      .split(/<t[hd]\b/i)
      .slice(1)
      .map((cell) => textOf(`<td${cell}`))
      .filter((cell) => cell !== '')
    if (cells.length === 1) offer(start, above.slice(start, end))
  }
  return best
}

/**
 * True when the label at `at` is about something other than the product itself: the package,
 * a part of the product ("Plocha na spaní", "Sedák"), the product in another state, or it
 * stands under a heading that is not about sizes of the product at all.
 */
function isAboutSomethingElse(
  html: string,
  at: number,
  isData: boolean,
): boolean {
  const near = html.slice(Math.max(0, at - 300), at)
  // In the page's data there are no headings: only the keys just before the label.
  if (isData) return PACKAGE.test(near.slice(-250))
  const row = near.lastIndexOf('<tr')
  if (row === -1) {
    if (PACKAGE.test(near.slice(-250))) return true
  } else {
    // In a table: what the label's own row says before it.
    const inRow = near.slice(row)
    if (PACKAGE.test(inRow)) return true
    if (!isAboutProduct(textOf(inRow.replace(/^<tr[^>]{0,200}>?/, ''))))
      return true
  }
  const heading = headingAbove(html, at)
  return heading !== null && !isAboutProduct(heading.text, heading.raw)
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
  let candidates = 0
  for (let count = 0; count < MAX_OCCURRENCES; count++) {
    const found = CELL_LABEL.exec(html)
    if (!found) break
    const at = found.index
    const before = html.slice(Math.max(0, at - 24), at)
    if (!BEFORE_LABEL.test(before)) continue
    if (++candidates > MAX_CANDIDATES) break
    const word = found[0].slice(found[0].lastIndexOf(' ') + 1)
    const side = LABELS[word.toLowerCase()]
    // Spaces of every kind made one: the patterns below then have nothing to try twice.
    let rest = spaced(
      html.slice(at + found[0].length, at + found[0].length + 700),
    )
    const after = AFTER_LABEL.exec(rest)
    const labelUnit = after?.[1]
    rest = rest.slice(after?.[0].length ?? 0)
    // A letter here means the label goes on: "Výška sedáku", "Hloubka pračky by měla…".
    rest = rest.slice(SEPARATOR.exec(rest)?.[0].length ?? 0)
    const number = NUMBER.exec(rest)
    if (!number) continue
    const isData = before.trimEnd().endsWith('"')
    if (isAboutSomethingElse(html, at, isData)) continue
    rest = rest.slice(number[0].length)
    const unit = UNIT_AFTER.exec(rest)
    const afterValue = textOf(rest.slice(unit?.[0].length ?? 0, 260))
    if (
      GOES_ON.test(rest) ||
      GOES_ON.test(afterValue) ||
      // In a table the next cell begins with a digit: a column per variant.
      (!isData && /^\d/.test(afterValue))
    ) {
      readings.doubt(side)
      continue
    }
    // A number without a unit anywhere is not a size: nothing is known about this side from it.
    readings.add(
      side,
      toMillimetres(amountOf(number[0]), unit?.[1] ?? labelUnit),
    )
  }
  return readings
}

// --- The description ---

const NUMBER_TEXT = '(\\d{1,5}(?:[.,]\\d{1,2})?)'
const TEXT_LABEL = new RegExp(
  `(${LABEL_WORDS}) ?:? ?${NUMBER_TEXT} ?(${UNIT_WORDS})${UNIT_END}( ?(?:[-–/x×+±]|až|to|do) ?\\d)?`,
  'gi',
)
const TIMES = ' ?[x×] ?'
const LETTER = '([ŠVHDWLBT])'
const ORDER = `\\(? ?${LETTER}${TIMES}${LETTER}${TIMES}${LETTER} ?\\)?`
const TRIPLE = `${NUMBER_TEXT}${TIMES}${NUMBER_TEXT}${TIMES}${NUMBER_TEXT} ?(mm|cm|m)${UNIT_END}`
/** "(Š x V x H): 120 x 200 x 58 cm", or the letters after the numbers. */
const ORDER_FIRST = new RegExp(`${ORDER} ?:? ?${TRIPLE}`, 'gi')
const ORDER_LAST = new RegExp(`${TRIPLE} ?${ORDER}`, 'gi')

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
 * What the words before a size in running text make of it: `other` when they speak of the
 * package, of a part ("Sedák: výška 45 cm") or of another state; `loose` when the label is
 * only a word in a phrase ("maximální výška 120 cm"); else `product`.
 */
function clauseBefore(text: string, at: number): 'product' | 'other' | 'loose' {
  const back = text.slice(Math.max(0, at - 200), at)
  // The sentence the size is in, up to it.
  const cut = Math.max(
    back.lastIndexOf('. '),
    back.lastIndexOf('! '),
    back.lastIndexOf('? '),
    back.lastIndexOf('•'),
    back.lastIndexOf('|'),
    back.lastIndexOf('\n'),
  )
  const clause = back.slice(cut + 1)
  if (PACKAGE.test(clause) || OTHER_STATE.test(clause)) return 'other'
  // "Sedák: výška 45 cm, šířka 50 cm": what stands before the colon says whose sizes follow.
  const colon = clause.lastIndexOf(':')
  if (colon !== -1) {
    const lead = clause.slice(0, colon)
    if (!isAboutProduct(lead.slice(lead.lastIndexOf(',') + 1))) return 'other'
  }
  const last = clause.trimEnd().slice(-1)
  return last === '' || /[,;:(/–-]/.test(last) ? 'product' : 'loose'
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
  const source = spacedLines(text.slice(0, 5000))
  for (const match of source.matchAll(TEXT_LABEL)) {
    // A label inside a longer word ("nadšířka") is not one.
    if (/\p{L}/u.test(source.slice(Math.max(0, match.index - 1), match.index)))
      continue
    const side = LABELS[match[1].toLowerCase()]
    const about = clauseBefore(source, match.index)
    if (about === 'other') continue
    // The fourth group is there only when the number goes on (a range, another size).
    const [, , amount, unit, goesOn] = match as Array<string | undefined>
    if (about === 'loose' || goesOn !== undefined) readings.doubt(side)
    else readings.add(side, toMillimetres(amountOf(amount ?? ''), unit))
  }
  const triple = (
    at: number,
    letters: string[],
    numbers: string[],
    unit: string,
  ) => {
    const sides = sidesOf(letters)
    if (!sides || clauseBefore(source, at) === 'other') return
    sides.forEach((side, index) =>
      readings.add(side, toMillimetres(amountOf(numbers[index]), unit)),
    )
  }
  for (const match of source.matchAll(ORDER_FIRST))
    triple(match.index, match.slice(1, 4), match.slice(4, 7), match[7])
  for (const match of source.matchAll(ORDER_LAST))
    triple(match.index, match.slice(5, 8), match.slice(1, 4), match[4])
  return readings
}

/**
 * The size of the product on a page, with where it was read. `product` is the page's JSON-LD
 * Product, `texts` its descriptions (from the markup and the tags for link previews).
 * The first source that gives a side is the answer, whole: what one source says is not filled
 * in from another. A side a surer source was unsure about is not taken from a lesser one.
 * Null when no side could be read.
 */
export function findSizes(page: {
  product?: Json | undefined
  html: string
  texts: ReadonlyArray<string | undefined>
}): FoundSizes | null {
  // Read one after another, and only as far as needed: the page is searched only when its
  // product data says nothing.
  const sources: Array<[SizeSource, () => Readings]> = [
    ['markup', () => readMarkup(page.product)],
    ['specification', () => readSpecification(page.html)],
    ['description', () => readText(page.texts.filter(Boolean).join('. \n'))],
  ]
  const blocked = new Set<keyof Sizes>()
  for (const [source, read] of sources) {
    const readings = read()
    const sizes = readings.sizes(blocked)
    if (Object.keys(sizes).length > 0) return { ...sizes, source }
    for (const side of readings.unsureSides()) blocked.add(side)
  }
  return null
}
