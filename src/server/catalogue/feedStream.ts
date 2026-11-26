// The feed as text while it downloads: decoded in the encoding its XML declaration names
// (UTF-8 when it names none), and given up when nothing arrives for a while, so that one stalled
// shop does not hold up the rest of the night's import.

/** How far into the feed its XML declaration is looked for. */
const DECLARATION_BYTES = 200

function encodingOf(head: Uint8Array): string {
  const text = new TextDecoder('ascii').decode(head.slice(0, DECLARATION_BYTES))
  const match =
    /^\uFEFF?<\?xml[^>]*encoding=["']([A-Za-z0-9._-]{1,40})["']/.exec(text)
  return match ? match[1].toLowerCase() : 'utf-8'
}

export async function* decodeFeed(
  bytes: AsyncIterable<Uint8Array>,
): AsyncIterable<string> {
  let decoder: TextDecoder | null = null
  for await (const chunk of bytes) {
    if (!decoder) {
      try {
        decoder = new TextDecoder(encodingOf(chunk))
      } catch {
        // An encoding the runtime does not know: read it as UTF-8.
        decoder = new TextDecoder()
      }
    }
    yield decoder.decode(chunk, { stream: true })
  }
  const rest = decoder?.decode() ?? ''
  if (rest) yield rest
}

export async function* withIdleTimeout<T>(
  source: AsyncIterable<T>,
  ms: number,
): AsyncIterable<T> {
  const iterator = source[Symbol.asyncIterator]()
  for (;;) {
    let timer: ReturnType<typeof setTimeout> | undefined
    const stalled = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('the feed stalled')), ms)
    })
    try {
      const next = await Promise.race([iterator.next(), stalled])
      if (next.done) return
      yield next.value
    } finally {
      clearTimeout(timer)
    }
  }
}
