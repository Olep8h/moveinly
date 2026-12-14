// One page of an S3 ListObjectsV2 answer (Neon's object storage and R2 both speak it).

export interface ListedObject {
  key: string
  size: number
}

export interface ListingPage {
  objects: ListedObject[]
  /** The token for the next page, or null on the last one. */
  next: string | null
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
}

function unescapeXml(text: string): string {
  return text.replace(
    /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,
    (whole, name: string) => {
      if (name.startsWith('#x') || name.startsWith('#X'))
        return String.fromCodePoint(parseInt(name.slice(2), 16))
      if (name.startsWith('#'))
        return String.fromCodePoint(Number(name.slice(1)))
      return ENTITIES[name] ?? whole
    },
  )
}

const field = (xml: string, name: string): string | null => {
  const match = new RegExp(`<${name}>([^<]*)</${name}>`).exec(xml)
  return match ? unescapeXml(match[1]) : null
}

export function parseListing(xml: string): ListingPage {
  const objects: ListedObject[] = []
  for (const match of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
    const key = field(match[1], 'Key')
    const sizeText = field(match[1], 'Size')
    const size = sizeText === null ? NaN : Number(sizeText)
    if (key === null || !Number.isSafeInteger(size) || size < 0)
      throw new Error('A listing entry without a key or a size')
    objects.push({ key, size })
  }
  const truncated = field(xml, 'IsTruncated') === 'true'
  const next = truncated ? field(xml, 'NextContinuationToken') : null
  if (truncated && !next)
    throw new Error('A truncated listing without a continuation token')
  return { objects, next }
}
