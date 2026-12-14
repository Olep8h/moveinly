// The weekly backup of production (docs/backup.md): the same job on the owner's Mac (mac/main.ts)
// and, kept in reserve, in a container on Cloudflare (run.ts).
// Dump → test restore and row counts → plan images → manifest → `age` → R2. Plain files exist only
// in a work folder under the temporary folder and are deleted before the upload; on the Mac that
// folder is a private one that lib.sh removes whatever happens here. The log shows steps, file
// names of the backup, sizes and the number of tables, never counts of rows, keys of images or data.
// Exit codes (EXIT): done; failed and the owner was mailed; failed and the mail did not go (whoever
// started the job then tells the owner in another way).
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkAge, encrypt } from './age'
import { sendAlert } from './alert'
import { openBucket } from './bucket'
import { alertSettings, jobSettings } from './env'
import type { JobSettings } from './env'
import { folderOf } from './folders'
import { downloadImages, packImages } from './imagesArchive'
import { missingTables, parseRowCounts, parseTableNames } from './manifest'
import type { Manifest } from './manifest'
import {
  clientVersion,
  dumpProduction,
  queryProduction,
  startNativeServer,
} from './pgNative'
import {
  BACKUP_FILES,
  DATA_LEFT_OUT,
  EXIT,
  JOB_TIME_LIMIT_MS,
} from './settings'
import { ROW_COUNTS_SCRIPT, SERVER_VERSION, TABLE_NAMES } from './sql'
import { BackupError, say } from './tools'
import { clientMajor, serverMajor } from './versions'

const mb = (bytes: number) => `${(bytes / 1048576).toFixed(2)} MB`
const PARTS = ['dump', 'images', 'manifest'] as const
const PLAIN = {
  dump: 'db.dump',
  images: 'images.tar',
  manifest: 'manifest.json',
} as const

async function backUp(settings: JobSettings, started: Date): Promise<void> {
  const { databaseUrl, images, backups, recipient } = settings
  const folder = folderOf(started)
  const work = join(tmpdir(), `moveinly-backup-${folder}`)
  await rm(work, { recursive: true, force: true })
  await mkdir(work, { recursive: true, mode: 0o700 })

  try {
    say(`Backup ${folder}`)
    say(`age ${await checkAge()}`)
    const client = clientMajor(await clientVersion())
    const server = serverMajor(
      await queryProduction(databaseUrl, 'The server version', SERVER_VERSION),
    )
    if (client === null || server === null || client !== server)
      throw new BackupError(
        `pg_dump ${client ?? '?'} does not match the server's ${server ?? '?'}`,
      )
    say(`Postgres ${server}, pg_dump ${client}`)

    const productionTables = parseTableNames(
      await queryProduction(databaseUrl, 'The list of tables', TABLE_NAMES),
    )
    const dump = join(work, PLAIN.dump)
    await dumpProduction(databaseUrl, dump)
    say(`Dump done (${mb((await stat(dump)).size)})`)

    const db = await startNativeServer()
    let tables
    try {
      await db.restore(dump)
      const restored = parseTableNames(
        await db.query('The restored tables', TABLE_NAMES),
      )
      const { notRestored, notInProduction } = missingTables(
        productionTables,
        restored,
      )
      if (notRestored.length > 0 || notInProduction.length > 0)
        throw new BackupError(
          `The restore's tables differ: not restored ${notRestored.join(', ') || 'none'}; ` +
            `not in production ${notInProduction.join(', ') || 'none'}`,
        )
      tables = parseRowCounts(
        await db.query('Counting rows', ROW_COUNTS_SCRIPT),
      )
      if (tables.length !== restored.length)
        throw new BackupError('The row counts do not cover every table')
    } finally {
      await db.stop()
    }
    say(`Test restore: ${tables.length} tables, the same as in production`)

    const imageDir = join(work, 'images')
    const imageList = await downloadImages(openBucket(images), imageDir)
    await packImages(imageDir, imageList, join(work, PLAIN.images))
    await rm(imageDir, { recursive: true, force: true })
    say('Plan images done')

    const manifest: Manifest = {
      version: 1,
      folder,
      postgres: { server, client },
      dataLeftOut: [...DATA_LEFT_OUT],
      tables,
      images: imageList,
    }
    await writeFile(join(work, PLAIN.manifest), JSON.stringify(manifest), {
      mode: 0o600,
    })

    const recipientsFile = join(work, 'recipient.txt')
    await writeFile(recipientsFile, `${recipient}\n`, { mode: 0o600 })
    for (const part of PARTS) {
      await encrypt(
        recipientsFile,
        join(work, PLAIN[part]),
        join(work, BACKUP_FILES[part]),
      )
      await rm(join(work, PLAIN[part]))
    }
    say('Encrypted')

    const bucket = openBucket(backups)
    for (const part of PARTS) {
      const key = `${folder}/${BACKUP_FILES[part]}`
      const body = await readFile(join(work, BACKUP_FILES[part]))
      await bucket.putNew(key, body)
      const stored = await bucket.size(key)
      if (stored !== body.byteLength)
        throw new BackupError(`${key}: the stored size differs`)
      say(`Uploaded ${key} (${mb(body.byteLength)})`)
    }
    say('Backup done')
  } finally {
    await rm(work, { recursive: true, force: true })
  }
}

/** Our own errors are fixed sentences; anything else is named by its kind only. */
function reasonOf(error: unknown): string {
  return error instanceof BackupError ||
    (error instanceof Error && error.name === 'BucketError')
    ? error.message
    : `unexpected ${error instanceof Error ? error.name : typeof error}`
}

/** Runs one backup with the settings in `env`; `logs` says in the failure mail where its log is. */
export async function runJob(
  env: Record<string, string | undefined>,
  logs: string,
): Promise<number> {
  const started = new Date()
  let failure: string
  const parsed = jobSettings(env)
  if (!parsed.ok) failure = `Settings: ${parsed.problems.join('; ')}`
  else {
    let timer: NodeJS.Timeout | undefined
    const limit = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () =>
          reject(
            new BackupError(
              `Not done in ${JOB_TIME_LIMIT_MS / 60_000} minutes`,
            ),
          ),
        JOB_TIME_LIMIT_MS,
      )
    })
    try {
      await Promise.race([backUp(parsed.settings, started), limit])
      return EXIT.done
    } catch (error) {
      failure = reasonOf(error)
    } finally {
      clearTimeout(timer)
    }
  }
  console.error(`Backup failed: ${failure}`)
  const alert = alertSettings(env)
  // A rehearsal (scripts/backup/rehearse.sh) never mails.
  if (!alert || env.BACKUP_REHEARSAL === 'on') return EXIT.failedUnmailed
  try {
    await sendAlert(alert, failure, started, logs)
    say('The owner was mailed')
    return EXIT.failedMailed
  } catch (error) {
    console.error(`The failure mail did not go: ${reasonOf(error)}`)
    return EXIT.failedUnmailed
  }
}
