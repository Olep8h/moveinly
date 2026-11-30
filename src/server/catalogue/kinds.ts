// Which of our item kinds a shop's product is, from the shop's category path and the product's
// name. Rules are data, per shop; the first that matches wins. A rule may name no kind: the
// product is then left out on purpose (a console table among coffee tables). A product no rule
// matches has no kind and is not stored; the import counts it.
import type { ShopId } from './types'

export interface KindRule {
  category: RegExp
  /** When given, the name must match too. */
  name?: RegExp
  kind: string | null
}

/** Bonami's Google feed, Czech: `Kategorie > Nábytek > …`. */
const BONAMI: KindRule[] = [
  {
    category: /> Rohové sedací soupravy$/,
    name: /tvaru U|do U\b/i,
    kind: 'sofa_u',
  },
  { category: /> Rohové sedací soupravy$/, kind: 'sofa_corner' },
  { category: /> Pohovky a gauče$/, name: /rozkládací/i, kind: 'sofa_bed' },
  { category: /> Pohovky a gauče$/, kind: 'sofa' },
  {
    category: /> Hotové sestavy modulárních pohovek$/,
    name: /rohov/i,
    kind: 'sofa_corner',
  },
  { category: /> Hotové sestavy modulárních pohovek$/, kind: 'sofa' },
  { category: /> Křesla$/, kind: 'armchair' },
  { category: /> Postele > Jednolůžkové/, kind: 'bed_single' },
  { category: /> Dětské postele$/, kind: 'bed_single' },
  { category: /> Postele > /, kind: 'bed' },
  { category: /> Jídelní stoly$/, name: /kulat|ø/i, kind: 'table_round' },
  { category: /> Jídelní stoly$/, kind: 'table' },
  { category: /> Konferenční stolky$/, kind: 'coffee_table' },
  { category: /> Odkládací stolky$/, kind: 'coffee_table' },
  { category: /> Noční stolky$/, kind: 'nightstand' },
  { category: /> Pracovní a psací stoly$/, kind: 'desk' },
  { category: /> Jídelní židle$/, kind: 'chair' },
  { category: /> Barové židle$/, kind: 'bar_stool' },
  { category: /> Kancelářské židle$/, kind: 'office_chair' },
  { category: /> Šatní skříně$/, kind: 'wardrobe' },
  { category: /> Komody a skříňky > Příborníky$/, kind: 'sideboard' },
  { category: /> Vitríny$/, kind: 'sideboard' },
  { category: /> Komody a skříňky > /, kind: 'dresser' },
  { category: /> Knihovny a regály > /, kind: 'bookshelf' },
  { category: /> Úložné prostory > Police$/, kind: 'shelf' },
  { category: /> TV stolky$/, kind: 'tv_stand' },
  { category: /> Botníky$/, kind: 'shoe_cabinet' },
  { category: /> Taburety, pufy a podnožky > /, kind: 'pouf' },
  { category: /> Lenošky a taburety > Lavice$/, kind: 'bench' },
  { category: /> Stropní a závěsná svítidla > Lustry$/, kind: 'pendant_lamp' },
  { category: /> Stropní a závěsná svítidla > Závěsná/, kind: 'pendant_lamp' },
  { category: /> Stropní a závěsná svítidla > Stropní/, kind: 'ceiling_lamp' },
  { category: /> Svítidla > Stojací lampy$/, kind: 'floor_lamp' },
  { category: /> Svítidla > Stolní lampy\s*$/, kind: 'table_lamp' },
  { category: /> Dekorace > Zrcadla$/, kind: 'mirror' },
  { category: /> Koberce a rohožky > Rohožky$/, kind: null },
  { category: /> (Koberce|Venkovní koberce|Dětské koberce)$/, kind: 'rug' },
]

/** Bonami.sk: the same tree in Slovak, `Kategórie > Nábytok > …`. */
const BONAMI_SK: KindRule[] = [
  {
    category: /> Rohové pohovky$/,
    // "(do tvaru "U")", "(pravý roh/do tvaru "U")", "(do "U")"
    name: /do (?:tvaru )?(?:"|&quot;)?U\b/,
    kind: 'sofa_u',
  },
  { category: /> Rohové pohovky$/, kind: 'sofa_corner' },
  { category: /> Pohovky a gauče$/, name: /rozkladac/i, kind: 'sofa_bed' },
  { category: /> Pohovky a gauče$/, kind: 'sofa' },
  {
    category: /> Hotové zostavy modulárnych pohoviek$/,
    name: /rohov/i,
    kind: 'sofa_corner',
  },
  { category: /> Hotové zostavy modulárnych pohoviek$/, kind: 'sofa' },
  { category: /> Nábytok > Kreslá$/, kind: 'armchair' },
  { category: /> Postele > Jednolôžkové/, kind: 'bed_single' },
  { category: /> Detské postele$/, kind: 'bed_single' },
  { category: /> Postele > /, kind: 'bed' },
  {
    category: /> Jedálenské stoly$/,
    name: /okrúhl|ø|⌀/i,
    kind: 'table_round',
  },
  { category: /> Jedálenské stoly$/, kind: 'table' },
  { category: /> (Konferenčné|Odkladacie) stolíky$/, kind: 'coffee_table' },
  { category: /> Nočné stolíky$/, kind: 'nightstand' },
  { category: /> (Pracovné a písacie stoly|Toaletné stolíky)$/, kind: 'desk' },
  { category: /> Jedálenské stoličky$/, kind: 'chair' },
  { category: /> Barové stoličky$/, kind: 'bar_stool' },
  { category: /> Kancelárske stoličky$/, kind: 'office_chair' },
  { category: /> Šatníkové skrine$/, kind: 'wardrobe' },
  { category: /> Vitríny$/, kind: 'sideboard' },
  { category: /> Komody a skrinky > /, kind: 'dresser' },
  { category: /> Knižnice a regály > /, kind: 'bookshelf' },
  { category: /> Úložné priestory > Police$/, kind: 'shelf' },
  { category: /> TV stolíky$/, kind: 'tv_stand' },
  { category: /> Skrinky na topánky$/, kind: 'shoe_cabinet' },
  { category: /> Taburety, pufy a podnožky > /, kind: 'pouf' },
  { category: /> Lavice$/, kind: 'bench' },
  { category: /> Stropné a závesné svietidlá > Lustre$/, kind: 'pendant_lamp' },
  { category: /> Stropné a závesné svietidlá > Závesné/, kind: 'pendant_lamp' },
  { category: /> Stropné a závesné svietidlá > Stropné/, kind: 'ceiling_lamp' },
  { category: /> Svietidlá > Stojacie lampy$/, kind: 'floor_lamp' },
  { category: /> Svietidlá > Stolové lampy\s*$/, kind: 'table_lamp' },
  { category: /> Dekorácie > Zrkadlá$/, kind: 'mirror' },
  { category: /> Koberce a rohožky > Rohožky$/, kind: null },
  { category: /> (Koberce|Vonkajšie koberce|Detské koberce)$/, kind: 'rug' },
]

/** A Heureka category: the last part of the path, in Czech or Slovak. */
const last = (...names: string[]) => new RegExp(`\\| (?:${names.join('|')})$`)

const SOFA_SETS = last('Sedací soupravy', 'Sedacie súpravy')
const SOFAS = last('Pohovky')
const SOFA_BED = /rozkládací|rozkladac|váľanda|válenda/i
const LAMPS = last('Stolní lampy', 'Lampy')

/**
 * The Heureka category tree (`Heureka.cz | Nábytek | …`, `Heureka.sk | Nábytok | …`), shared by
 * the shops with a Heureka feed (Nejlevnějšínábytek, Kondela CZ and SK).
 */
const HEUREKA: KindRule[] = [
  // The name first, where shops put a product in a wrong category.
  {
    category: /./,
    name: /^(toaletní stolek|toaletný stolík|toalený stolík|psací stůl|písací stôl)/i,
    kind: 'desk',
  },
  { category: /./, name: /^konzolov/i, kind: null },
  { category: SOFA_SETS, name: /do U|tvaru U|\bU\b/, kind: 'sofa_u' },
  {
    category: SOFA_SETS,
    // Kondela names a corner sofa set only by the side of its corner; on a daybed or a
    // one-armed sofa the side is that of its arm.
    name: /rohov|^sedac\S* (?:souprava|súprava)\b.*(?<!\p{L})(?:levá|pravá|ľavá)(?!\p{L})/iu,
    kind: 'sofa_corner',
  },
  { category: SOFA_SETS, name: SOFA_BED, kind: 'sofa_bed' },
  { category: SOFA_SETS, kind: 'sofa' },
  { category: SOFAS, name: SOFA_BED, kind: 'sofa_bed' },
  { category: SOFAS, kind: 'sofa' },
  { category: last('Křesla', 'Kreslá', 'Hojdacie kreslá'), kind: 'armchair' },
  { category: last('Taburety', 'Taburetky'), name: /^lavic/i, kind: 'bench' },
  { category: last('Taburety', 'Taburetky'), kind: 'pouf' },
  { category: last('Šatní skříně', 'Šatníkové skrine'), kind: 'wardrobe' },
  { category: last('Komody'), kind: 'dresser' },
  { category: last('Postele'), kind: 'bed' },
  {
    category: last(
      'Jídelní židle',
      'Jedálenské stoličky',
      'Jídelna \\| Židle',
      'Jedáleň \\| Stoličky',
    ),
    kind: 'chair',
  },
  // Kondela's "Stoličky" in the kitchen are chairs for a meeting table; a kneeling chair is not.
  { category: last('Kuchyně \\| Stoličky'), name: /židle/i, kind: 'chair' },
  { category: last('Barové židle', 'Barové stoličky'), kind: 'bar_stool' },
  {
    category: last('Jídelní stoly', 'Jedálenské stoly'),
    name: /kulat|okrúhl|ø/i,
    kind: 'table_round',
  },
  { category: last('Jídelní stoly', 'Jedálenské stoly'), kind: 'table' },
  {
    category: last('Konferenční stolky', 'Konferenčné stolíky'),
    kind: 'coffee_table',
  },
  { category: last('TV stolky', 'TV stolíky'), kind: 'tv_stand' },
  { category: last('Noční stolky', 'Nočné stolíky'), kind: 'nightstand' },
  {
    category: last(
      'Psací a pracovní stoly',
      'Písacie a pracovné stoly',
      'Psací stoly',
      'Písacie stoly',
      'PC stoly',
      'Herné stoly',
    ),
    kind: 'desk',
  },
  {
    category: last(
      'Kancelářské židle',
      'Kancelárske stoličky',
      'Kancelářská křesla',
      'Kancelárske kreslá',
      'Herné kreslá',
    ),
    kind: 'office_chair',
  },
  // The top part of a cabinet, sold on its own, is not a cabinet.
  { category: last('Vitríny'), name: /nástavec|nadstavec/i, kind: null },
  { category: last('Vitríny'), kind: 'sideboard' },
  { category: last('Knihovny', 'Knižnice'), kind: 'bookshelf' },
  {
    category: last('Regály a poličky'),
    name: /polič|police|polica|závěsná skříňka|závesná skrinka|visící|visiaca/i,
    kind: 'shelf',
  },
  { category: last('Regály a poličky'), kind: 'bookshelf' },
  { category: last('Botníky'), kind: 'shoe_cabinet' },
  {
    category: last('Koberce a koberečky', 'Koberce a koberčeky'),
    kind: 'rug',
  },
  // Kondela puts dish drainers among mirrors: only a mirror by its name is one.
  {
    category: last('Zrcadla', 'Zrkadlá'),
    name: /zrcad|zrkad/i,
    kind: 'mirror',
  },
  {
    category: LAMPS,
    name: /^(visící|visiaca|závěsn|závesn)/i,
    kind: 'pendant_lamp',
  },
  { category: LAMPS, name: /^(stolní|stolná)/i, kind: 'table_lamp' },
  { category: LAMPS, name: /^(stojací|stojacia)/i, kind: 'floor_lamp' },
  {
    category: last('Koupelnový nábytek', 'Kúpeľňový nábytok'),
    kind: 'bathroom_cabinet',
  },
]

/**
 * Tvojregal's own tree (`Regály podľa rozmeru a série | …`): mostly shelving. Shelving for the
 * home is taken; for shops, pallets, industry and wine, and the workshop furniture, is not.
 */
const TVOJREGAL: KindRule[] = [
  {
    category:
      /^Regály podľa rozmeru a série \| (Paletový predaj|Regály do predajne|Priemyselné|Doplnky|Regály na víno|Regály a držiaky)/,
    kind: null,
  },
  {
    category: /^Regály podľa rozmeru a série \| Regály na topánky/,
    kind: 'shoe_cabinet',
  },
  { category: /^Regály podľa rozmeru a série \| /, kind: 'bookshelf' },
  { category: /\| Šatníkové skrine$/, kind: 'wardrobe' },
  {
    category: /^Dom, byt \| Nábytok$/,
    name: /konferenčn|príručn/i,
    kind: 'coffee_table',
  },
  {
    category: /^Dom, byt \| Nábytok$/,
    name: /kancelársk|písac|pracovn/i,
    kind: 'desk',
  },
  { category: /^Dom, byt \| Nábytok$/, name: /stôl/i, kind: 'table' },
  { category: /^Dom, byt \| Stoličky$/, kind: 'chair' },
  {
    category: /^Dom, byt \| Komody a priručné organizéry$/,
    name: /nočn/i,
    kind: 'nightstand',
  },
]

export const RULES: Record<ShopId, KindRule[]> = {
  'bonami-cz': BONAMI,
  'bonami-sk': BONAMI_SK,
  'nejlevnejsinabytek-cz': HEUREKA,
  'kondela-cz': HEUREKA,
  'kondela-sk': HEUREKA,
  'tvojregal-sk': TVOJREGAL,
}

/**
 * What a name that starts with it sells is a part or an accessory of the furniture, not the
 * furniture (review of 2026-11-30, 2.3): a headrest among sofas, a drawer or a rail among beds.
 * Only the first word counts: "a sofa with arms" is a sofa.
 */
const ACCESSORY =
  /^\s*(?:opěrk|opierk|područk|podrúčk|polštář|vankúš|potah|poťah|nožičk|nohy\b|noha\b|zásuvk|zábran|kryt|přehoz|prehoz|chránič|rošt\b|rošty)/i

/** A mattress size in a name: "90x200", "160 × 200 cm"; the first number is the width. */
const MATTRESS = /(?:^|[^\d])(\d{2,3})\s*[x×]\s*(?:19|20|21|22)\d(?!\d)/
const SINGLE_WORDS = /jednolůžk|jednolôžk|válend|váland/i
const DOUBLE_WORDS = /dvoulůžk|dvojlôžk|manželsk/i
/** Up to a 120 cm mattress a bed is for one; from 140 cm for two. */
const SINGLE_UP_TO_CM = 120
const DOUBLE_FROM_CM = 140

/** A bed for one or two, as its name tells it (review of 2026-11-30, 2.1); null when it does not. */
function bedClassOf(name: string): 'single' | 'double' | null {
  const size = MATTRESS.exec(name)
  if (size) {
    const width = Number(size[1])
    if (width <= SINGLE_UP_TO_CM) return 'single'
    if (width >= DOUBLE_FROM_CM) return 'double'
  }
  if (SINGLE_WORDS.test(name)) return 'single'
  if (DOUBLE_WORDS.test(name)) return 'double'
  return null
}

const BED_KINDS = new Set(['bed', 'bed_single'])
const bedKind = (bedClass: 'single' | 'double') =>
  bedClass === 'single' ? 'bed_single' : 'bed'

/** The kind of a shop's product, or null when it is not something that stands on the plan. */
export function kindOf(
  shop: ShopId,
  category: string,
  name: string,
): string | null {
  const path = category.trim()
  for (const rule of RULES[shop]) {
    if (!rule.category.test(path)) continue
    if (rule.name && !rule.name.test(name)) continue
    if (rule.kind === null || ACCESSORY.test(name)) return null
    // Shops put beds for one and for two in one category: the name tells them apart.
    if (BED_KINDS.has(rule.kind)) {
      const bedClass = bedClassOf(name)
      return bedClass === null ? rule.kind : bedKind(bedClass)
    }
    return rule.kind
  }
  return null
}

/**
 * A bed whose name does not say who it is for, told by its own width once its sizes are known:
 * a frame under 135 cm wide is for one (a 120 cm mattress and its frame). Other kinds, a name
 * that tells, and unknown sizes change nothing.
 */
const SINGLE_FRAME_UNDER_MM = 1350

export function bedKindBySize(
  kind: string,
  name: string,
  sizes: { width: number | null; depth: number | null },
): string {
  if (kind !== 'bed' || bedClassOf(name) !== null) return kind
  const sides = [sizes.width, sizes.depth].filter(
    (side): side is number => side !== null && side > 0,
  )
  if (sides.length === 0) return kind
  return Math.min(...sides) < SINGLE_FRAME_UNDER_MM ? 'bed_single' : kind
}
