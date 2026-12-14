// The monthly restore check, on the owner's Mac (docs/backup.md):
//   pnpm backup:restore-check --identity <key file> [--folder <2026-12-13T0517Z>] [--keep]
// Downloads the newest backup (.env.backup.local), decrypts it with the owner's key file, restores
// it into a throwaway Postgres 18 and compares every table's rows and every plan image with the
// manifest. The key is never read by this script, only passed to `age`. restore-check.sh gives it a
// private temporary folder and removes that, with the server, however this ends.
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { checkAge, decrypt } from './age'
import { openBucket } from './bucket'
import { checkSettings } from './env'
import { ageInDays, isTooOld, newestBackup, timeOfFolder } from './folders'
import { imageKeyOf } from './imageFiles'
import { unpackImages } from './imagesArchive'
import { MAC_DEFAULTS } from './mac/defaults'
import {
  compareImages,
  compareTables,
  manifestSchema,
  parseRowCounts,
} from './manifest'
import { startNativeServer } from './pgNative'
import { BACKUP_FILES, MAX_BACKUP_AGE_DAYS } from './settings'
import { REFERENCED_IMAGES, ROW_COUNTS_SCRIPT } from './sql'
import { BackupError, say } from './tools'

async function main(): Promise<boolean> {
  const { values } = parseArgs({
    options: {
      identity: { type: 'string' },
      folder: { type: 'string' },
      keep: { type: 'boolean', default: false },
    },
  })
  if (!values.identity)
    throw new BackupError('Give the key file: --identity <path>')
  const mode = (await stat(values.identity)).mode & 0o777
  if ((mode & 0o077) !== 0)
    throw new BackupError(
      `The key file can be read by others (mode ${mode.toString(8)}): chmod 600 it`,
    )
  const parsed = checkSettings({ ...MAC_DEFAULTS, ...process.env })
  if (!parsed.ok)
    throw new BackupError(
      `Settings (.env.backup.local): ${parsed.problems.join('; ')}`,
    )
  say(`age ${await checkAge()}`)

  const bucket = openBucket(parsed.settings.backups)
  const keys = (await bucket.list()).map((object) => object.key)
  const folder = values.folder ?? newestBackup(keys)
  if (!folder || !timeOfFolder(folder))
    throw new BackupError('No whole backup in the bucket')
  const age = ageInDays(folder, new Date())
  say(`Backup ${folder} (${age} days old)`)
  let fine = true
  if (!values.folder && isTooOld(folder, new Date())) {
    say(
      `! The newest backup is older than ${MAX_BACKUP_AGE_DAYS} days: is the weekly job running?`,
    )
    fine = false
  }

  const work = await mkdtemp(join(tmpdir(), 'moveinly-restore-'))
  let keepServer = false
  const db = await (async () => {
    for (const part of ['dump', 'images', 'manifest'] as const) {
      const file = join(work, BACKUP_FILES[part])
      await writeFile(
        file,
        await bucket.get(`${folder}/${BACKUP_FILES[part]}`),
        { mode: 0o600 },
      )
      await decrypt(values.identity!, file, file.replace(/\.age$/, ''))
    }
    say('Downloaded and decrypted')
    return startNativeServer()
  })().catch(async (error: unknown) => {
    await rm(work, { recursive: true, force: true })
    throw error
  })

  try {
    const manifest = manifestSchema.parse(
      JSON.parse(await readFile(join(work, 'manifest.json'), 'utf8')),
    )
    await db.restore(join(work, 'db.dump'))
    const found = parseRowCounts(
      await db.query('Counting rows', ROW_COUNTS_SCRIPT),
    )
    const differences = compareTables(manifest.tables, found)
    for (const table of manifest.tables) {
      const difference = differences.find((d) => d.table === table.table)
      say(
        difference
          ? `  ${table.table}: differs (backup ${difference.expected ?? '-'}, restored ${difference.found ?? '-'})`
          : `  ${table.table}: ${table.rows} rows, ok`,
      )
    }
    for (const extra of differences.filter((d) => d.expected === null))
      say(`  ${extra.table}: restored but not in the manifest`)
    if (differences.length > 0) fine = false
    say(`Tables: ${manifest.tables.length}, differing ${differences.length}`)

    const images = await unpackImages(
      join(work, 'images.tar'),
      join(work, 'images'),
    )
    const check = compareImages(manifest.images, images)
    const have = new Set(images.map((image) => image.key))
    const named = (
      await db.query('The images the projects name', `${REFERENCED_IMAGES};\n`)
    )
      .split('\n')
      .filter((line) => line.trim() !== '')
      .map((line) => {
        const [owner, id] = line.split('\t')
        return imageKeyOf(owner, id)
      })
    const missingNamed = named.filter((key) => !have.has(key)).length
    say(
      `Images: ${images.length} (manifest ${manifest.images.length}); missing ${check.missing}, ` +
        `changed ${check.differing}, unexpected ${check.extra}; named by projects ${named.length}, ` +
        `not in the copy ${missingNamed}`,
    )
    if (check.missing + check.differing + check.extra > 0) fine = false
    // An image a project names may have been removed between the dump and the copy: worth a look,
    // not a failure on its own.
    if (missingNamed > 0)
      say(
        '! Some images the projects name are not in the copy (see docs/backup.md)',
      )

    keepServer = values.keep
    return fine
  } finally {
    if (keepServer) {
      // restore-check.sh leaves its folder alone when it finds this file, and says how to remove it.
      await writeFile(join(tmpdir(), 'keep'), '')
      say(`Kept: the files in ${work}, the database running beside them`)
      say(`  psql ${db.connection}`)
    } else {
      await db.stop()
      await rm(work, { recursive: true, force: true })
      say('Removed the files and the database')
    }
  }
}

main().then(
  (fine) => {
    say(fine ? 'Restore check passed' : 'Restore check FAILED')
    process.exit(fine ? 0 : 1)
  },
  (error: unknown) => {
    const message =
      error instanceof BackupError ||
      (error instanceof Error && error.name === 'BucketError')
        ? error.message
        : error instanceof Error
          ? `${error.name}: ${error.message}`
          : String(error)
    console.error(`Restore check failed: ${message}`)
    process.exit(1)
  },
)
