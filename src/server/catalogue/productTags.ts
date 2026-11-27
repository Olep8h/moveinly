// A product's palette and materials from the shop's own colour and material words (Czech and
// Slovak, as the feeds write them). Rules are data: word beginnings per tag, matched at the start
// of a word. See docs/superpowers/specs/2026-11-27-product-style-tags-design.md.
import { MATERIAL_IDS } from '#/domain'
import type { MaterialId, PaletteId } from '#/domain'

/** Kinds whose legs are not what the product is made of: a sofa on metal legs is no metal sofa. */
export const SOFT_KINDS: ReadonlySet<string> = new Set([
  'sofa',
  'sofa_bed',
  'sofa_corner',
  'sofa_small',
  'sofa_u',
  'armchair',
  'bed',
  'bed_single',
  'pouf',
])

/** A test for words starting with one of these beginnings. */
function startsOf(...beginnings: string[]): RegExp {
  return new RegExp(`(?<!\\p{L})(?:${beginnings.join('|')})`, 'u')
}

const MULTI = startsOf(
  'barevn',
  'farebn',
  'vícebarevn',
  'viacfarebn',
  'vzor',
  'pestr',
)
const DARK_MODIFIER = startsOf('tmav')
const LIGHT_MODIFIER = startsOf('světl', 'svetl')
const WOOD_COLOURS = [
  'dub',
  'buk',
  'ořech',
  'orech',
  'borovic',
  'sonoma',
  'wenge',
  'jasan',
  'třešeň',
  'čerešň',
  'artisan',
]

/** Base colours in the order they are tried on one word. */
const COLOURS: ReadonlyArray<readonly [PaletteId, RegExp]> = [
  [
    'light',
    startsOf(
      'bíl',
      'biel',
      'krémov',
      'smetanov',
      'smotanov',
      'průhledn',
      'priehľadn',
    ),
  ],
  [
    'neutral',
    startsOf('šed', 'siv', 'béžov', 'stříbrn', 'striebor', 'antracit'),
  ],
  [
    'warm',
    startsOf(
      'hněd',
      'hned',
      'přírodn',
      'prírodn',
      'oranžov',
      'zlat',
      'měděn',
      'meden',
      'terakot',
      'khaki',
      ...WOOD_COLOURS,
    ),
  ],
  ['dark', startsOf('čern', 'čiern', 'grafit')],
  [
    'colourful',
    startsOf(
      'zelen',
      'modr',
      'červen',
      'žlut',
      'žlt',
      'růžov',
      'ružov',
      'fialov',
      'tyrkysov',
      'vínov',
      'bordó',
      'bordov',
      'oliv',
      'petrolej',
      'mentolov',
    ),
  ],
]

const colourWords = (colour: string): string[] =>
  colour
    .toLowerCase()
    .split(/[/,;+&]| a | i /)
    .map((word) => word.trim())
    .filter((word) => word !== '')

/** "světlešedá", "svetlosivá", "tmavošedá": the shade is a modifier, the rest is the colour. */
const SHADE_PREFIX =
  /(?<!\p{L})(?:světle|svetlo|tmavo|tmavě|tmave)-?(?=\p{L})/gu

const baseOf = (word: string): PaletteId | null => {
  const plain = word.replace(SHADE_PREFIX, '')
  return COLOURS.find(([, test]) => test.test(plain))?.[0] ?? null
}

/** The product's palette from its colour, or null when the colour says nothing we know. */
export function paletteOf(colour: string | null): PaletteId | null {
  if (colour === null) return null
  const words = colourWords(colour)
  if (words.some((word) => MULTI.test(word))) return 'colourful'
  const bases = words.flatMap((word) => {
    const base = baseOf(word)
    return base ? [base] : []
  })
  // Two bright colours, or a bright one among three or more, make a colourful product;
  // several calm ones ("béžová/bílá/hnědá") do not.
  const bright = bases.filter((base) => base === 'colourful').length
  if (bright >= 2 || (bright >= 1 && bases.length >= 3)) return 'colourful'
  if (words.some((word) => DARK_MODIFIER.test(word))) return 'dark'
  const main = bases.at(0)
  if (main === undefined) return null
  const light = words.some((word) => LIGHT_MODIFIER.test(word))
  return light && (main === 'neutral' || main === 'warm') ? 'light' : main
}

const LEGS = startsOf('nožk', 'nožič', 'nôž', 'noh', 'podnož')
// Not "dřevotříska" or "dřevovláknitá deska" (boards, below), not "buklé" (a fabric).
const WOOD = startsOf(
  'dřev(?!otřísk|ovlákn|oplast)',
  'drev(?!otriesk|ovlákn|oplast)',
  'masiv',
  'masív',
  'dub',
  'buk(?!l)',
  'borovic',
  'bambus',
  'překližk',
  'preglejk',
  'eukalypt',
  'jasan',
  'ořech',
  'orech',
  'teak',
  'akáci',
  'mango',
  'ohýban',
  'bříz',
  'brez',
)
const BOARD = startsOf(
  'lamino',
  'mdf',
  'dřevotřísk',
  'drevotriesk',
  'dtd',
  'ltd',
  'hdf',
  'voštinov',
  'dřevovlákn',
  'drevovlákn',
  'dřevoplast',
  'drevoplast',
  'dýh',
)
/** A colour that names a wood: a board in it is a wood decor. */
const WOOD_DECOR = startsOf('přírodn', 'prírodn', ...WOOD_COLOURS)
const LIGHT_WOOD = startsOf(
  'přírodn',
  'prírodn',
  'světl',
  'svetl',
  'bíl',
  'biel',
  'béžov',
  'dub',
  'buk',
  'borovic',
  'jasan',
  'bříz',
  'brez',
)
/** Woods that are dark by themselves. */
const DARK_SPECIES = startsOf(
  'ořech',
  'orech',
  'wenge',
  'wotan',
  'lefkas',
  'třešeň',
  'čerešň',
)
/** Materials other than wood, by the beginnings of their words. */
const FAMILIES: ReadonlyArray<readonly [MaterialId, RegExp]> = [
  [
    'fabric',
    new RegExp(
      `${
        startsOf(
          'látk',
          'polyester',
          'vln',
          'čalou',
          'čalún',
          'polstrov',
          'samet',
          'zamat',
          'žinylk',
          'ženilk',
          'bavln',
          'textil',
          'manšestr',
          'menčester',
          'buklé',
          'bouclé',
          'viskóz',
          'mikrovlák',
          'vlák',
          'nylon',
          'ľan',
          'jut',
          'polyamid',
          'lyocell',
          'plyš',
        ).source
      }|(?<!\\p{L})len(?!\\p{L})`,
      'u',
    ),
  ],
  // Fur ("kožešina", "kožušina") is not leather.
  ['leather', new RegExp(`(?<!\\p{L})(?:kůž|ekokůž|ekokož|kož(?!eš|uš))`, 'u')],
  [
    'metal',
    startsOf(
      'kov',
      'celokov',
      'chrom',
      'chróm',
      'ocel',
      'oceľ',
      'želez',
      'hliník',
      'mosaz',
      'mosadz',
      'nerez',
    ),
  ],
  [
    'rattan',
    startsOf('ratan', 'proutí', 'prútie', 'výplet', 'mořsk', 'morsk', 'rákos'),
  ],
  [
    'stone',
    startsOf(
      'mramor',
      'kámen',
      'kameň',
      'beton',
      'betón',
      'cement',
      'břidlic',
      'bridlic',
      'terrazz',
      'travertin',
      'žul',
    ),
  ],
  ['plaster', startsOf('sádr', 'omítk', 'omietk')],
  ['brick', startsOf('cihl', 'tehl')],
]

/** A part of a colour that is only a shade ("tmavá", "světlá"): it belongs to the main colour. */
const SHADE_ONLY = /^(?:tmav|světl|svetl)\p{L}*$/u
/** Main colours that make a wood dark: brown, black. */
const DARK_MAIN = startsOf('hněd', 'hned', 'čern', 'čiern')

/**
 * Which wood a wooden product is, by its colour. The main colour (the first part) and a shade
 * written as a part of its own ("hnědá/tmavá") tint the wood; another colour after a slash
 * ("dub sonoma/černá") is of the legs or the frame and does not (owner, 2026-11-27). A dark
 * species darkens it wherever it is named.
 */
function woodOf(colour: string | null): MaterialId {
  const parts = colour === null ? [] : colourWords(colour)
  if (parts.some((part) => DARK_SPECIES.test(part))) return 'dark-wood'
  const main = parts.at(0) ?? ''
  const shades = [
    main,
    ...parts.slice(1).filter((part) => SHADE_ONLY.test(part)),
  ]
  if (shades.some((part) => DARK_MODIFIER.test(part))) return 'dark-wood'
  if (shades.some((part) => LIGHT_MODIFIER.test(part))) return 'light-wood'
  if (DARK_MAIN.test(main)) return 'dark-wood'
  if (LIGHT_WOOD.test(main)) return 'light-wood'
  return 'wood'
}

/** The product's materials, in the order of `MATERIAL_IDS`. */
export function materialsOf(
  materials: readonly string[],
  colour: string | null,
  kind: string,
): MaterialId[] {
  const tone = (colour ?? '').toLowerCase()
  const found = new Set<MaterialId>()
  // "látka, kovové nožky": the parts of one line are read one by one, so only the legs go.
  const parts = materials.flatMap((text) => text.toLowerCase().split(/[,;/]/))
  for (const words of parts) {
    if (SOFT_KINDS.has(kind) && LEGS.test(words)) continue
    if (WOOD.test(words) || (BOARD.test(words) && WOOD_DECOR.test(tone)))
      found.add(woodOf(colour))
    for (const [material, test] of FAMILIES)
      if (test.test(words)) found.add(material)
  }
  return MATERIAL_IDS.filter((id) => found.has(id))
}
