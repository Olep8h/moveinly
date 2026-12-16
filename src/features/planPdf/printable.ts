/**
 * What the embedded fonts can draw: Latin with the letters of Czech, Slovak and their neighbours,
 * Cyrillic, and common signs. `printable.test.ts` holds this to the font files.
 */
const DRAWABLE: ReadonlyArray<readonly [number, number]> = [
  [0x0020, 0x007e],
  [0x00a0, 0x00ac],
  [0x00ae, 0x0148],
  [0x014a, 0x017f],
  [0x0218, 0x021b],
  [0x0400, 0x045f],
  [0x0490, 0x0491],
  [0x2013, 0x2014],
  [0x2018, 0x201a],
  [0x201c, 0x201e],
  [0x2022, 0x2022],
  [0x2026, 0x2026],
  [0x20ac, 0x20ac],
  [0x2122, 0x2122],
  [0x2212, 0x2212],
]

function isDrawable(char: string): boolean {
  const code = char.codePointAt(0) ?? 0
  return DRAWABLE.some(([from, to]) => code >= from && code <= to)
}

/**
 * A text as it can be printed. People name their rooms with anything: an emoji is left out, a
 * letter the fonts have not becomes "?" rather than an empty box. Every space is one space.
 */
export function printable(text: string): string {
  return Array.from(text.normalize('NFC'))
    .map((char) => {
      if (isDrawable(char)) return char
      if (/\s/u.test(char)) return ' '
      return /\p{L}|\p{N}/u.test(char) ? '?' : ''
    })
    .join('')
    .replace(/ {2,}/g, ' ')
    .trim()
}
