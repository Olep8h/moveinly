// What a chosen file is, by its first bytes (a name or a type can say anything). Pure.

export type FileKind = 'jpeg' | 'png' | 'webp' | 'pdf'

/** A file larger than this is not read at all (a picture is made smaller only once it is read). */
export const MAX_FILE_BYTES = 50 * 1024 * 1024

/** What `input accept` offers; the bytes decide in the end. */
export const ACCEPTED_FILES =
  'image/png,image/jpeg,image/webp,application/pdf,.pdf,.png,.jpg,.jpeg,.webp'

const startsWith = (bytes: Uint8Array, prefix: readonly number[], at = 0) =>
  prefix.every((byte, i) => bytes[at + i] === byte)

const ascii = (text: string) => [...text].map((c) => c.charCodeAt(0))

export function sniffFileKind(bytes: Uint8Array): FileKind | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'jpeg'
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    return 'png'
  if (startsWith(bytes, ascii('RIFF')) && startsWith(bytes, ascii('WEBP'), 8))
    return 'webp'
  // A PDF may have a few bytes of rubbish before its header; readers accept it within 1 KB.
  const head = bytes.subarray(0, 1024)
  const marker = ascii('%PDF-')
  for (let i = 0; i + marker.length <= head.length; i++)
    if (startsWith(head, marker, i)) return 'pdf'
  return null
}
