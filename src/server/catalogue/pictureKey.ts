// A product picture's key: its address without the host, so the same picture served by two hosts
// (Bonami.cz and .sk, Kondela CZ and SK) is one picture to score (B6).

/** A picture's path without its host; the address itself when it cannot be read as one. */
export function pictureKey(imageUrl: string): string {
  try {
    return new URL(imageUrl).pathname
  } catch {
    return imageUrl
  }
}
