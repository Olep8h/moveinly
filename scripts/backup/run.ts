// The container's entry (workers/backup, kept in reserve: docs/backup.md, "The container, in reserve").
import { runJob } from './job'
import { EXIT, LOGS } from './settings'

runJob(process.env, LOGS.container).then(
  (code) => process.exit(code),
  () => process.exit(EXIT.failedUnmailed),
)
