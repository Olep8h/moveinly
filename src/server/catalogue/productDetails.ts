// What the product view shows beyond a card (review 2026-11-30, 1.2), as the import stores it:
// the gallery, the description as plain text and the feed's parameters, each within the spec's
// caps so the database stays small. See docs/superpowers/specs/2026-11-30-catalogue-page-b-design.md.
import { HTML_ENTITIES } from './feedEntries'
import { httpsOnly } from './feedValues'
import type { FeedParam } from './kindFacts'

export const MAX_IMAGES = 8
/** The stored description's length, "…" included. */
export const MAX_DESCRIPTION = 2000
export const MAX_PARAMS = 40
export const MAX_PARAM_TEXT = 200

/** The main image first, then the extra ones: https only, each once, at most 8. */
export function galleryOf(
  main: string | null,
  extra: readonly string[],
): string[] {
  const gallery: string[] = []
  for (const candidate of [main, ...extra]) {
    const url = httpsOnly(candidate?.trim() ?? null)
    if (url === null || /\s/.test(url) || gallery.includes(url)) continue
    gallery.push(url)
    if (gallery.length === MAX_IMAGES) break
  }
  return gallery
}

const XML_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
}

function decodeEntities(text: string): string {
  return text.replace(
    /&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z][a-z0-9]{0,31}));/gi,
    (whole, decimal?: string, hex?: string, name?: string) => {
      if (name !== undefined) {
        if (Object.hasOwn(XML_ENTITIES, name)) return XML_ENTITIES[name]
        return Object.hasOwn(HTML_ENTITIES, name) ? HTML_ENTITIES[name] : whole
      }
      const code =
        decimal !== undefined ? Number(decimal) : parseInt(hex ?? '', 16)
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole
    },
  )
}

/** A tag that ends a line of text. */
const LINE_END = /<(?:br\s*\/?|\/p|\/li|\/h[1-6]|\/div|\/tr)\s*>/gi
/** Anything shaped like a tag or a comment; a bare "<" in text ("< 50 cm") is not. */
const TAG =
  /<!--[\s\S]{0,10000}?-->|<\/?[a-z][a-z0-9]{0,15}(?:\s[^<>]{0,2000})?\/?>/gi

/** Cuts a text to `MAX_DESCRIPTION` characters with "…", at the last space before the limit. */
function cut(text: string): string {
  if (text.length <= MAX_DESCRIPTION) return text
  const head = text.slice(0, MAX_DESCRIPTION)
  const space = head.search(/\s\S*$/)
  let kept =
    space > 0 ? head.slice(0, space) : head.slice(0, MAX_DESCRIPTION - 1)
  // A character outside the basic plane is never cut in half.
  if (/[\ud800-\udbff]$/.test(kept)) kept = kept.slice(0, -1)
  return `${kept.trimEnd()}…`
}

/**
 * A feed's description as plain text: entities are decoded, then tags that end a line become
 * line breaks and other tags go (escaped ones too), spaces are collapsed (at most one empty
 * line in a row), and a long text is cut at a word. Null when nothing is left.
 */
export function plainDescription(raw: string): string | null {
  // Decoded first, so an escaped tag ("&lt;b&gt;") goes like a real one. The view renders text only.
  const text = decodeEntities(raw).replace(LINE_END, '\n').replace(TAG, '')
  const lines = text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
  const plain = lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return plain === '' ? null : cut(plain)
}

/** The feed's parameters as ordered pairs, without empty ones, at most 40 of at most 200 characters. */
export function paramsOf(
  params: readonly FeedParam[],
): Array<[string, string]> {
  const pairs: Array<[string, string]> = []
  for (const { name, value } of params) {
    const [key, text] = [name.trim(), value.trim()]
    if (key === '' || text === '') continue
    pairs.push([key.slice(0, MAX_PARAM_TEXT), text.slice(0, MAX_PARAM_TEXT)])
    if (pairs.length === MAX_PARAMS) break
  }
  return pairs
}
