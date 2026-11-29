// The baseline the models are compared with: a style from words in a product's name and
// materials (the "rules" option of the decision of 2026-11-24). At most two styles.
import type { StyleId } from '#/domain'

const startsOf = (...beginnings: string[]) =>
  new RegExp(`(?<!\\p{L})(?:${beginnings.join('|')})`, 'iu')

const WORDS: ReadonlyArray<readonly [StyleId, RegExp]> = [
  ['boho', startsOf('ratan', 'proutí', 'prútie', 'macramé', 'makramé', 'boho')],
  ['industrial', startsOf('industri', 'loft')],
  ['scandinavian', startsOf('skandináv', 'škandináv', 'nordic')],
  ['mid-century', startsOf('retro', 'mid-century', '60\\.')],
  ['classic', startsOf('chesterfield', 'zámeck', 'barok', 'klasick')],
  ['rustic', startsOf('rustik', 'venkov', 'vidiec', 'provence')],
  ['japandi', startsOf('japandi', 'wabi')],
  ['minimal', startsOf('minimal')],
]

export function styleFromWords(name: string, materials: string[]): StyleId[] {
  const text = [name, ...materials].join(' ')
  return WORDS.filter(([, test]) => test.test(text))
    .map(([style]) => style)
    .slice(0, 2)
}
