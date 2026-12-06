// Bytes as base64, the way the tiles travel (S2 contract: no `data:` prefix). Pure; done in
// chunks, so a picture of several megabytes never builds one huge argument list.

const CHUNK = 0x8000

export function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += CHUNK)
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  return btoa(binary)
}
