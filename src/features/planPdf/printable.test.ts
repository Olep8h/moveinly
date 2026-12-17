import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { printable } from './printable'

describe('printable', () => {
  it('keeps Czech, Slovak, German and Ukrainian letters and the signs of sizes', () => {
    const text =
      'Dětský pokoj ľščťžýáíéôäňďŕ ß · Вітальня ґ 120 × 80 cm, 18,5 m²'
    expect(printable(text)).toBe(text)
  })

  it('leaves out what is not a letter and marks the letters the font has not', () => {
    expect(printable('Kids 🧸 room')).toBe('Kids room')
    expect(printable('客厅')).toBe('??')
    expect(printable('a\n\tb')).toBe('a b')
  })

  it('puts a letter written as two characters together', () => {
    expect(printable('č')).toBe('č')
  })
})

/** The characters a font file has, read from its character map (format 4, Windows Unicode). */
function charactersOf(path: string): Set<number> {
  const font = readFileSync(new URL(path, import.meta.url))
  const tables = font.readUInt16BE(4)
  let cmap = 0
  for (let index = 0; index < tables; index++) {
    const entry = 12 + index * 16
    if (font.toString('latin1', entry, entry + 4) === 'cmap')
      cmap = font.readUInt32BE(entry + 8)
  }
  const found = new Set<number>()
  for (let index = 0; index < font.readUInt16BE(cmap + 2); index++) {
    const at = cmap + font.readUInt32BE(cmap + 4 + index * 8 + 4)
    if (font.readUInt16BE(at) !== 4) continue
    const segments = font.readUInt16BE(at + 6) / 2
    for (let segment = 0; segment < segments; segment++) {
      const end = font.readUInt16BE(at + 14 + segment * 2)
      const start = font.readUInt16BE(at + 16 + (segments + segment) * 2)
      for (let code = start; code <= end && code !== 0xffff; code++)
        found.add(code)
    }
  }
  return found
}

describe('the embedded fonts', () => {
  it.each(['./fonts/Inter-Regular.ttf', './fonts/Inter-SemiBold.ttf'])(
    '%s draws everything `printable` lets through',
    (path) => {
      const inFont = charactersOf(path)
      expect(inFont.size).toBeGreaterThan(400)
      const missing: string[] = []
      for (let code = 0x20; code < 0x2300; code++) {
        const char = String.fromCodePoint(code)
        if (printable(`a${char}a`).includes(char) && !inFont.has(code))
          missing.push(code.toString(16))
      }
      expect(missing).toEqual([])
    },
  )
})
