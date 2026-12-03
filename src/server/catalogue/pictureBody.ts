// A product picture's bytes for the style scoring (B6, step 3), read with a cap: a stated length
// over it is refused before the body is read, and reading stops as soon as the cap is passed, so
// no more than the cap is ever held.

/** The picture's bytes; null when it is empty or longer than `limit`. */
export async function readPictureBody(
  response: Response,
  limit: number,
): Promise<Uint8Array<ArrayBuffer> | null> {
  const stated = Number(response.headers.get('content-length') ?? Number.NaN)
  if (Number.isFinite(stated) && stated > limit) {
    await response.body?.cancel().catch(() => undefined)
    return null
  }
  const reader = response.body?.getReader()
  if (!reader) return null
  const pieces: Uint8Array[] = []
  let length = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    length += value.byteLength
    if (length > limit) {
      await reader.cancel().catch(() => undefined)
      return null
    }
    pieces.push(value)
  }
  if (length === 0) return null
  const whole = new Uint8Array(length)
  let offset = 0
  for (const piece of pieces) {
    whole.set(piece, offset)
    offset += piece.byteLength
  }
  return whole
}
