// The plan images as one tar file: copied from Neon's bucket by the job, unpacked and checked by
// the restore check. Keys are paths in the archive (`<owner>/<image id>`).
import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { Bucket } from './bucket'
import { archivePath, isCopied } from './imageFiles'
import type { ImageEntry } from './manifest'
import { BackupError, mustRun } from './tools'

const sha256 = (bytes: Uint8Array) =>
  createHash('sha256').update(bytes).digest('hex')

/** Downloads every plan image (not the feedback screenshots) into `dir`. */
export async function downloadImages(
  bucket: Bucket,
  dir: string,
): Promise<ImageEntry[]> {
  const entries: ImageEntry[] = []
  for (const object of await bucket.list()) {
    if (!isCopied(object.key)) continue
    const path = archivePath(object.key)
    if (!path)
      throw new BackupError('A plan image has a key that cannot be a file name')
    const bytes = await bucket.get(object.key)
    await mkdir(dirname(join(dir, path)), { recursive: true, mode: 0o700 })
    await writeFile(join(dir, path), bytes, { mode: 0o600 })
    entries.push({
      key: object.key,
      size: bytes.byteLength,
      sha256: sha256(bytes),
    })
  }
  return entries.sort((a, b) => a.key.localeCompare(b.key))
}

export async function packImages(
  dir: string,
  entries: readonly ImageEntry[],
  file: string,
): Promise<void> {
  await mkdir(dir, { recursive: true, mode: 0o700 })
  await mustRun('tar (pack)', 'tar', ['-cf', file, '-C', dir, '-T', '-'], {
    input: entries.map((entry) => `${entry.key}\n`).join(''),
  })
}

export async function unpackImages(
  file: string,
  dir: string,
): Promise<ImageEntry[]> {
  await mkdir(dir, { recursive: true, mode: 0o700 })
  await mustRun('tar (unpack)', 'tar', ['-xf', file, '-C', dir])
  const entries: ImageEntry[] = []
  for (const owner of await readdir(dir, { withFileTypes: true })) {
    if (!owner.isDirectory()) continue
    for (const image of await readdir(join(dir, owner.name), {
      withFileTypes: true,
    })) {
      if (!image.isFile()) continue
      const bytes = await readFile(join(dir, owner.name, image.name))
      entries.push({
        key: `${owner.name}/${image.name}`,
        size: bytes.byteLength,
        sha256: sha256(bytes),
      })
    }
  }
  return entries.sort((a, b) => a.key.localeCompare(b.key))
}
