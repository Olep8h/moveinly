// Czech numbers in words, to compare a number heard as digits with one written out. The basic form
// only: "pěti" is still near enough to "pět" for the comparison.
const SMALL =
  'nula jedna dva tři čtyři pět šest sedm osm devět deset jedenáct dvanáct třináct čtrnáct patnáct šestnáct sedmnáct osmnáct devatenáct'.split(
    ' ',
  )
const TENS =
  '- - dvacet třicet čtyřicet padesát šedesát sedmdesát osmdesát devadesát'.split(
    ' ',
  )

function hundreds(count: number): string {
  if (count === 1) return 'sto'
  if (count === 2) return 'dvě stě'
  return `${SMALL[count]} ${count < 5 ? 'sta' : 'set'}`
}

function thousands(count: number): string {
  if (count === 1) return 'tisíc'
  return `${numberInWords(count)} ${count < 5 ? 'tisíce' : 'tisíc'}`
}

/** Whole numbers from 0 to 999 999. */
export function numberInWords(number: number): string {
  if (number < 20) return SMALL[number]
  const [size, part] =
    number < 100
      ? [10, (count: number) => TENS[count]]
      : number < 1000
        ? [100, hundreds]
        : [1000, thousands]
  const rest = number % size
  const first = part(Math.floor(number / size))
  return rest === 0 ? first : `${first} ${numberInWords(rest)}`
}
