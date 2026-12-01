import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { feedEntryReader } from './feedEntries'
import { productFromHeureka } from './heurekaFeed'
import {
  MAX_DESCRIPTION,
  MAX_IMAGES,
  galleryOf,
  paramsOf,
  plainDescription,
} from './productDetails'
import type { FeedEntry } from './types'

function heurekaEntries(file: string): FeedEntry[] {
  const list: FeedEntry[] = []
  const reader = feedEntryReader('SHOPITEM', (entry) => list.push(entry))
  reader.write(
    readFileSync(new URL(`./fixtures/${file}`, import.meta.url), 'utf8'),
  )
  reader.close()
  return list
}

describe('galleryOf', () => {
  it('main first, https only, no repeats, at most 8', () => {
    const main = 'https://img.example/1.jpg'
    const extra = [
      'http://img.example/2.jpg',
      main,
      ' https://img.example/3.jpg ',
      'https://img.example/3.jpg',
      '',
      ...Array.from({ length: 10 }, (_, i) => `https://img.example/x${i}.jpg`),
    ]
    const gallery = galleryOf(main, extra)
    expect(gallery).toHaveLength(MAX_IMAGES)
    expect(gallery[0]).toBe(main)
    expect(gallery[1]).toBe('https://img.example/3.jpg')
    expect(new Set(gallery).size).toBe(gallery.length)
    expect(gallery.every((url) => url.startsWith('https://'))).toBe(true)
  })

  it('no main image: the extra ones; none at all: empty', () => {
    expect(galleryOf(null, ['https://img.example/2.jpg'])).toEqual([
      'https://img.example/2.jpg',
    ])
    expect(galleryOf(null, [])).toEqual([])
    expect(galleryOf('http://img.example/1.jpg', [])).toEqual([])
  })

  it("Kondela's list split on ';' gives 8 https addresses", () => {
    const [entry] = heurekaEntries('kondela-cz.xml')
    const product = productFromHeureka(entry, 'CZK')
    if (!product) throw new Error('unreadable')
    expect(product.images.length).toBeGreaterThan(8)
    const gallery = galleryOf(product.imageUrl, product.images)
    expect(gallery).toHaveLength(8)
    expect(gallery.every((url) => /^https:\/\/\S+$/.test(url))).toBe(true)
  })
})

describe('plainDescription', () => {
  it("Tvojregal's HTML becomes plain text cut at 2000 characters", () => {
    // The first description of the fixture: HTML of nearly 8000 characters, 3359 once plain.
    const long = heurekaEntries('tvojregal-sk.xml')[0].fields.DESCRIPTION?.[0]
    if (long === undefined) throw new Error('no description')
    const text = plainDescription(long)
    expect(text).not.toBeNull()
    expect(text).not.toContain('<')
    expect(text).not.toContain('&nbsp;')
    expect(text?.length).toBeLessThanOrEqual(MAX_DESCRIPTION)
    expect(text?.endsWith('…')).toBe(true)
  })

  it('a cut never splits a word, Czech letters stay whole', () => {
    const raw = 'žluťoučký kůň úpěl ďábelské ódy '.repeat(100)
    const text = plainDescription(raw)
    expect(text?.length).toBeLessThanOrEqual(MAX_DESCRIPTION)
    expect(text?.endsWith('…')).toBe(true)
    const words = (text ?? '').slice(0, -1).split(' ')
    const known = new Set(raw.trim().split(' '))
    for (const word of words) expect(known.has(word)).toBe(true)
  })

  it('a text without spaces is cut hard', () => {
    const text = plainDescription('ž'.repeat(3000))
    expect(text?.length).toBe(MAX_DESCRIPTION)
    expect(text?.endsWith('ž…')).toBe(true)
  })

  it('only HTML or spaces gives null', () => {
    expect(plainDescription('<p> </p>')).toBeNull()
    expect(plainDescription('&nbsp;<br/>')).toBeNull()
    expect(plainDescription('   \n  ')).toBeNull()
    expect(plainDescription('')).toBeNull()
  })

  it('tags that end a line become line breaks, entities are decoded', () => {
    expect(
      plainDescription(
        '<h2>Stůl</h2><p>Deska&nbsp;z&nbsp;dubu &amp; kov</p><ul><li>a</li><li>b</li></ul><br><br><br><p>konec</p>',
      ),
    ).toBe('Stůl\nDeska z dubu & kov\na\nb\n\nkonec')
    expect(plainDescription('výška &lt; 50 cm, &#8222;dub&#x201C;')).toBe(
      'výška < 50 cm, „dub“',
    )
    expect(plainDescription('a < b a c > d')).toBe('a < b a c > d')
  })

  it('escaped markup goes like real markup: entities are decoded before tags are stripped', () => {
    expect(
      plainDescription(
        '&lt;p&gt;Stůl &lt;b&gt;z dubu&lt;/b&gt;&lt;/p&gt;konec',
      ),
    ).toBe('Stůl z dubu\nkonec')
    expect(plainDescription('<p>Stůl <b>z dubu</b></p>konec')).toBe(
      'Stůl z dubu\nkonec',
    )
    expect(
      plainDescription(
        '&lt;script&gt;alert(1)&lt;/script&gt;&lt;img src=x&gt;',
      ),
    ).toBe('alert(1)')
    expect(plainDescription('výška &lt; 50 cm')).toBe('výška < 50 cm')
  })

  it("Kondela's line breaks are kept", () => {
    const raw = heurekaEntries('kondela-cz.xml')
      .map((entry) => entry.fields.DESCRIPTION?.[0] ?? '')
      .find((text) => text.includes('\n'))
    if (raw === undefined) throw new Error('no description with lines')
    expect(plainDescription(raw)).toContain('\n')
  })
})

describe('paramsOf', () => {
  it('keeps the order, at most 40 pairs of at most 200 characters', () => {
    const many = Array.from({ length: 45 }, (_, i) => ({
      name: `p${i}`,
      value: i === 0 ? 'x'.repeat(250) : `v${i}`,
    }))
    const pairs = paramsOf(many)
    expect(pairs).toHaveLength(40)
    expect(pairs[0]).toEqual(['p0', 'x'.repeat(200)])
    expect(pairs[1]).toEqual(['p1', 'v1'])
    expect(pairs[39]).toEqual(['p39', 'v39'])
  })

  it('skips empty names and values', () => {
    expect(
      paramsOf([
        { name: '', value: 'a' },
        { name: 'b', value: ' ' },
        { name: ' Barva ', value: ' bílá ' },
      ]),
    ).toEqual([['Barva', 'bílá']])
  })
})
