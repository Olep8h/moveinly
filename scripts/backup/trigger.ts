// The container in reserve: `pnpm backup:container:trigger [--alert-test]`: starts a backup now, or sends the failure mail as a test,
// through the backup Worker (workers/backup). Reads BACKUP_WORKER_URL and BACKUP_TRIGGER_TOKEN
// from the job's settings file; prints only the Worker's short answer.
import { parseArgs } from 'node:util'

const { values } = parseArgs({
  options: { 'alert-test': { type: 'boolean', default: false } },
})
const base = process.env.BACKUP_WORKER_URL?.trim()
const token = process.env.BACKUP_TRIGGER_TOKEN?.trim()
if (!base || !token) {
  console.error(
    'Set BACKUP_WORKER_URL and BACKUP_TRIGGER_TOKEN in the settings file (docs/backup.md)',
  )
  process.exit(1)
}
const path = values['alert-test'] ? '/alert-test' : '/run'
const answer = await fetch(new URL(path, base), {
  method: 'POST',
  headers: { authorization: `Bearer ${token}` },
})
console.log(`${answer.status} ${(await answer.text()).trim()}`)
process.exit(answer.ok || answer.status === 409 ? 0 : 1)
