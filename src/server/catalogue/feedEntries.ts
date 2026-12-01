// Turns a feed's XML, given in pieces as it arrives, into plain entries: the texts of each
// entry's child elements, and Heureka's PARAM name and value pairs. Elements nested deeper
// (a list of extra images, a product detail block) are left out.
import { SaxesParser } from 'saxes'
import type { FeedEntry } from './types'

export const HTML_ENTITIES: Readonly<Record<string, string>> = {
  nbsp: '\u00a0',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  laquo: '«',
  raquo: '»',
  bdquo: '„',
  ldquo: '“',
  rdquo: '”',
  lsquo: '‘',
  rsquo: '’',
  sbquo: '‚',
  times: '×',
  deg: '°',
  euro: '€',
  copy: '©',
  reg: '®',
  trade: '™',
  shy: '\u00ad',
}

/** An entity reference XML or HTML knows the shape of: `&name;`, `&#123;`, `&#x1F;`. */
const REFERENCE = /^&(?:[A-Za-z][A-Za-z0-9]{0,31}|#\d{1,7}|#x[0-9A-Fa-f]{1,6});/
/** How far back from the end of a piece a "&", "<" or "]" is held for the next piece. */
const HOLD = 40

/**
 * Escapes the "&" a shop left bare ("Stůl & židle"), outside CDATA, while the feed comes in
 * pieces: the end of a piece that may be the start of a reference or a CDATA mark waits for
 * the next one.
 */
function strayAmpersands() {
  let inCdata = false
  let held = ''
  const escape = (text: string): string => {
    let out = ''
    let at = 0
    while (at < text.length) {
      if (inCdata) {
        const end = text.indexOf(']]>', at)
        if (end < 0) {
          out += text.slice(at)
          break
        }
        out += text.slice(at, end + 3)
        at = end + 3
        inCdata = false
        continue
      }
      const cdata = text.indexOf('<![CDATA[', at)
      const amp = text.indexOf('&', at)
      if (amp >= 0 && (cdata < 0 || amp < cdata)) {
        out += text.slice(at, amp)
        out += REFERENCE.test(text.slice(amp, amp + 40)) ? '&' : '&amp;'
        at = amp + 1
      } else if (cdata >= 0) {
        out += text.slice(at, cdata + 9)
        at = cdata + 9
        inCdata = true
      } else {
        out += text.slice(at)
        break
      }
    }
    return out
  }
  return {
    push: (chunk: string): string => {
      const text = held + chunk
      const tail = Math.max(0, text.length - HOLD)
      const cut = Math.max(
        text.lastIndexOf('&'),
        text.lastIndexOf('<'),
        text.lastIndexOf(']'),
      )
      const keep = cut >= tail ? cut : text.length
      held = text.slice(keep)
      return escape(text.slice(0, keep))
    },
    end: (): string => {
      const rest = held
      held = ''
      return escape(rest)
    },
  }
}

export interface FeedEntryReader {
  write: (chunk: string) => void
  close: () => void
}

export function feedEntryReader(
  entryTag: 'entry' | 'item' | 'SHOPITEM',
  onEntry: (entry: FeedEntry) => void,
): FeedEntryReader {
  const parser = new SaxesParser()
  // Shops write HTML entities into XML; they are read as what they mean.
  Object.assign(parser.ENTITIES, HTML_ENTITIES)
  /** A fault of the feed's structure (it broke off, a tag is not closed): the feed is not read. */
  let broken: Error | null = null
  parser.on('error', (error) => {
    // A stray "&" or an unknown entity is the shop's slip: the text is kept as written.
    if (/entity|character reference/i.test(error.message)) return
    broken ??= error
  })
  let entry: FeedEntry | null = null
  /** Depth below the entry: 1 for its children. */
  let depth = 0
  let field = ''
  let text = ''
  let hasChildren = false
  let param: { name: string; value: string } | null = null
  let paramPart: 'name' | 'value' | null = null
  let isFirst = true

  parser.on('opentag', (node) => {
    if (!entry) {
      if (node.name === entryTag) {
        entry = { fields: {}, params: [] }
        depth = 0
      }
      return
    }
    depth++
    if (depth === 1) {
      field = node.name
      text = ''
      hasChildren = false
      param = node.name === 'PARAM' ? { name: '', value: '' } : null
    } else {
      hasChildren = true
      if (depth === 2 && param)
        paramPart =
          node.name === 'PARAM_NAME'
            ? 'name'
            : node.name === 'VAL'
              ? 'value'
              : null
    }
  })
  const onText = (value: string) => {
    if (!entry) return
    if (depth === 1) text += value
    else if (depth === 2 && param && paramPart) param[paramPart] += value
  }
  parser.on('text', onText)
  parser.on('cdata', onText)
  parser.on('closetag', (node) => {
    if (!entry) return
    if (depth === 0) {
      if (node.name === entryTag) onEntry(entry)
      entry = null
      return
    }
    if (depth === 2) paramPart = null
    if (depth === 1) {
      if (param) {
        const name = param.name.trim()
        if (name) entry.params.push({ name, value: param.value.trim() })
        param = null
      } else if (!hasChildren) {
        ;(entry.fields[field] ??= []).push(text.trim())
      }
    }
    depth--
  })

  const ampersands = strayAmpersands()
  /** The fault the parser reported, if any (read through a function: it is set in a handler). */
  const fault = (): Error | null => broken
  return {
    write: (chunk) => {
      // A byte order mark before the XML declaration is not XML.
      const piece =
        isFirst && chunk.charCodeAt(0) === 0xfeff ? chunk.slice(1) : chunk
      isFirst = false
      parser.write(ampersands.push(piece))
      const error = fault()
      if (error) throw error
    },
    close: () => {
      parser.write(ampersands.end())
      parser.close()
      const error = fault()
      if (error) throw error
    },
  }
}
