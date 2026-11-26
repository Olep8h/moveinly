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

/** Bonami's Google feed: `Kategorie > Nábytek > …` (Bonami.sk is read with the same rules until its categories are known). */
const BONAMI: KindRule[] = [
  {
    category: /> Rohové sedací soupravy$/,
    name: /tvaru U|do U\b/i,
    kind: 'sofa_u',
  },
  { category: /> Rohové sedací soupravy$/, kind: 'sofa_corner' },
  { category: /> Pohovky a gauče$/, name: /rozkládací/i, kind: 'sofa_bed' },
  { category: /> Pohovky a gauče$/, kind: 'sofa' },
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

/**
 * The Heureka category tree (`Heureka.cz | Nábytek | …`), shared by every shop with a Heureka
 * feed. Slovak names are the same tree in Slovak, to be checked against the real feeds.
 */
const HEUREKA: KindRule[] = [
  // The name first, where shops put a product in a wrong category.
  {
    category: /./,
    name: /^(toaletní stolek|psací stůl|písací stôl)/i,
    kind: 'desk',
  },
  { category: /./, name: /^konzolov/i, kind: null },
  {
    category: /\| (Sedací soupravy|Sedacie súpravy)$/,
    name: /do U|tvaru U|\bU\b/,
    kind: 'sofa_u',
  },
  {
    category: /\| (Sedací soupravy|Sedacie súpravy)$/,
    name: /rohov/i,
    kind: 'sofa_corner',
  },
  {
    category: /\| (Sedací soupravy|Sedacie súpravy)$/,
    name: /rozkládací|rozkladacia|rozkladací/i,
    kind: 'sofa_bed',
  },
  { category: /\| (Sedací soupravy|Sedacie súpravy)$/, kind: 'sofa' },
  { category: /\| (Křesla|Kreslá)$/, kind: 'armchair' },
  { category: /\| (Taburety)$/, kind: 'pouf' },
  { category: /\| (Šatní skříně|Šatníkové skrine)$/, kind: 'wardrobe' },
  { category: /\| (Komody)$/, kind: 'dresser' },
  { category: /\| (Postele)$/, kind: 'bed' },
  { category: /\| (Jídelní židle|Jedálenské stoličky)$/, kind: 'chair' },
  {
    category: /\| (Jídelní stoly|Jedálenské stoly)$/,
    name: /kulat|okrúhl|ø/i,
    kind: 'table_round',
  },
  { category: /\| (Jídelní stoly|Jedálenské stoly)$/, kind: 'table' },
  {
    category: /\| (Konferenční stolky|Konferenčné stolíky)$/,
    kind: 'coffee_table',
  },
  { category: /\| (TV stolky|TV stolíky)$/, kind: 'tv_stand' },
  { category: /\| (Noční stolky|Nočné stolíky)$/, kind: 'nightstand' },
  {
    category: /\| (Psací a pracovní stoly|Písacie a pracovné stoly)$/,
    kind: 'desk',
  },
  {
    category: /\| (Kancelářské židle|Kancelárske stoličky)$/,
    kind: 'office_chair',
  },
  {
    category: /\| (Regály a poličky)$/,
    name: /polič|police|závěsná skříňka/i,
    kind: 'shelf',
  },
  { category: /\| (Regály a poličky)$/, kind: 'bookshelf' },
  { category: /\| (Botníky)$/, kind: 'shoe_cabinet' },
  {
    category: /\| (Koupelnový nábytek|Kúpeľňový nábytok)$/,
    kind: 'bathroom_cabinet',
  },
]

export const RULES: Record<ShopId, KindRule[]> = {
  'bonami-cz': BONAMI,
  'bonami-sk': BONAMI,
  'nejlevnejsinabytek-cz': HEUREKA,
  'kondela-cz': HEUREKA,
  'kondela-sk': HEUREKA,
  'tvojregal-sk': HEUREKA,
}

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
    return rule.kind
  }
  return null
}
