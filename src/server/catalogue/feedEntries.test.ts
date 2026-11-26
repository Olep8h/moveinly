import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { feedEntryReader } from './feedEntries'
import type { FeedEntry } from './types'

const fixture = (name: string) =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8')

function read(
  xml: string,
  tag: 'entry' | 'SHOPITEM',
  chunk = xml.length,
): FeedEntry[] {
  const entries: FeedEntry[] = []
  const reader = feedEntryReader(tag, (entry) => entries.push(entry))
  for (let at = 0; at < xml.length; at += chunk)
    reader.write(xml.slice(at, at + chunk))
  reader.close()
  return entries
}

describe('feedEntryReader', () => {
  it('splits a feed into entries in any chunking', () => {
    const xml = fixture('bonami-cz.xml')
    const whole = read(xml, 'entry')
    expect(whole).toHaveLength(28)
    expect(read(xml, 'entry', 7)).toEqual(whole)
    expect(whole[0].fields['g:id']).toEqual(['1910276'])
    expect(whole[0].fields['g:title']).toEqual([
      'Světle hnědá žinylková pohovka 174 cm Lani – Makamii',
    ])
  })

  it('reads the PARAM pairs of a Heureka item and leaves nested lists out of the fields', () => {
    const [first] = read(fixture('nejlevnejsinabytek-cz.xml'), 'SHOPITEM')
    expect(first.fields.ITEM_ID).toEqual(['252378'])
    expect(first.params).toContainEqual({ name: 'Šířka', value: '238 cm' })
    expect(first.fields.PARAM_NAME).toBeUndefined()
  })

  it('an unescaped ampersand or an HTML entity does not stop the feed', () => {
    const xml =
      '<SHOP><SHOPITEM><PRODUCT>Stůl & židle</PRODUCT></SHOPITEM>' +
      '<SHOPITEM><PRODUCT>Lampa&nbsp;2&ndash;3 m</PRODUCT></SHOPITEM>' +
      '<SHOPITEM><PRODUCT>Další</PRODUCT></SHOPITEM></SHOP>'
    const entries = read(xml, 'SHOPITEM')
    expect(read(xml, 'SHOPITEM', 3)).toEqual(entries)
    expect(entries.map((entry) => entry.fields.PRODUCT)).toEqual([
      ['Stůl & židle'],
      ['Lampa\u00a02–3 m'],
      ['Další'],
    ])
  })

  it('a feed that breaks off still fails', () => {
    expect(() =>
      read('<SHOP><SHOPITEM><PRODUCT>A</PRODUCT></SHOPITEM>', 'SHOPITEM'),
    ).toThrow()
  })

  it('decodes CDATA and entities', () => {
    const xml =
      '<SHOP><SHOPITEM><PRODUCT><![CDATA[Stůl & židle <b>]]></PRODUCT>' +
      '<DESCRIPTION>A &amp; B &#x161; &lt;</DESCRIPTION></SHOPITEM></SHOP>'
    const [entry] = read(xml, 'SHOPITEM')
    expect(read(xml, 'SHOPITEM', 4)).toEqual([entry])
    expect(entry.fields.PRODUCT).toEqual(['Stůl & židle <b>'])
    expect(entry.fields.DESCRIPTION).toEqual(['A & B š <'])
  })
})
