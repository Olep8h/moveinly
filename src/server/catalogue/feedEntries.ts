// Turns a feed's XML, given in pieces as it arrives, into plain entries: the texts of each
// entry's child elements, and Heureka's PARAM name and value pairs. Elements nested deeper
// (a list of extra images, a product detail block) are left out.
import { SaxesParser } from 'saxes'
import type { FeedEntry } from './types'

export interface FeedEntryReader {
  write: (chunk: string) => void
  close: () => void
}

export function feedEntryReader(
  entryTag: 'entry' | 'item' | 'SHOPITEM',
  onEntry: (entry: FeedEntry) => void,
): FeedEntryReader {
  const parser = new SaxesParser()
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

  return {
    write: (chunk) => {
      // A byte order mark before the XML declaration is not XML.
      parser.write(
        isFirst && chunk.charCodeAt(0) === 0xfeff ? chunk.slice(1) : chunk,
      )
      isFirst = false
    },
    close: () => void parser.close(),
  }
}
