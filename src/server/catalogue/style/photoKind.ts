// Whether a product's picture is on a white background ("packshot") or in a room ("interior"),
// from its border: the model reads the two differently, so the measurement reports them apart.

/** Near white: every colour channel at least this bright. */
const WHITE = 235
/** The share of near-white border pixels that makes a packshot. */
const PACKSHOT_SHARE = 0.6

export function photoKindOf(
  pixels: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  channels: number,
): 'packshot' | 'interior' {
  const bandX = Math.max(2, Math.round(width * 0.02))
  const bandY = Math.max(2, Math.round(height * 0.02))
  let border = 0
  let white = 0
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const inBand =
        x < bandX || x >= width - bandX || y < bandY || y >= height - bandY
      if (!inBand) continue
      border++
      const at = (y * width + x) * channels
      if (
        pixels[at] >= WHITE &&
        pixels[at + 1] >= WHITE &&
        pixels[at + 2] >= WHITE
      )
        white++
    }
  return border > 0 && white / border >= PACKSHOT_SHARE
    ? 'packshot'
    : 'interior'
}
