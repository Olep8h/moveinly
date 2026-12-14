// The weekly backup on the owner's Mac (docs/backup.md), bundled into one file by `pnpm
// backup:install` and started by run.sh, which gives it a private temporary folder and tells the
// owner on the screen when it fails.
//   (nothing)      a backup, if one is due (schedule.ts); --if-due says the same
//   --now          a backup in any case
//   --alert-test   only the failure mail, as a test
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { sendAlert } from '../alert'
import { alertSettings } from '../env'
import { runJob } from '../job'
import { EXIT, LOGS } from '../settings'
import { say } from '../tools'
import { MAC_DEFAULTS } from './defaults'
import { waitForNetwork } from './network'
import { isDue, readStamp } from './schedule'

async function main(): Promise<number> {
  const env = { ...MAC_DEFAULTS, ...process.env }
  const started = new Date()

  if (process.argv.includes('--alert-test')) {
    const alert = alertSettings(env)
    if (!alert) {
      console.error('No mail settings in .env.backup.local')
      return EXIT.failedUnmailed
    }
    await sendAlert(
      alert,
      'A test of the failure mail: nothing failed.',
      started,
      LOGS.mac,
    )
    say('The test mail was sent')
    return EXIT.done
  }

  const state = process.env.BACKUP_STATE_DIR
  if (!state) throw new Error('Start it through run.sh')
  const stamp = join(state, 'last-success')
  const last = readStamp(await readFile(stamp, 'utf8').catch(() => ''), started)
  if (!process.argv.includes('--now') && !isDue(last, started)) return EXIT.done

  say(`--- ${started.toISOString()}`)
  const endpoint = process.env.BACKUP_R2_ENDPOINT
  // Without a network the job is started all the same: it fails at its first step and says so.
  if (endpoint && !(await waitForNetwork(endpoint)))
    say('No network after ten minutes')
  const code = await runJob(env, LOGS.mac)
  if (code === EXIT.done) await writeFile(stamp, `${started.toISOString()}\n`)
  return code
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    // The kind only: a message of something unforeseen may quote anything.
    console.error(
      `Backup failed: unexpected ${error instanceof Error ? error.name : typeof error}`,
    )
    process.exit(EXIT.failedUnmailed)
  },
)
