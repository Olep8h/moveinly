// The weekly backup of production in a container: kept in reserve, not deployed (docs/backup.md; the
// backup runs on the owner's Mac, scripts/backup/mac). A cron trigger starts a container
// (container/Dockerfile: Postgres 18's tools, Node and age, running scripts/backup/run.ts) from a
// Durable Object that watches it. The container mails the owner itself when a run fails; this
// Worker mails when the container could not start, stopped without mailing, or left no backup.
import { DurableObject } from 'cloudflare:workers'
import { sendAlert } from '../../../scripts/backup/alert'
import { openBucket } from '../../../scripts/backup/bucket'
import { EXIT, LOGS } from '../../../scripts/backup/settings'
import {
  alertSettingsOf,
  containerEnv,
  exitCodeOf,
  routeOf,
  stalenessNote,
} from './control'
import type { BackupEnv, ContainerHandle, ExecutionContext } from './runtime'

/** The job sets itself a time limit of 12 minutes; monitor() holds the object for 15. */
const INACTIVITY_MS = 20 * 60_000

/** Mails the owner; true when Resend took the mail. */
async function tellOwner(env: BackupEnv, reason: string): Promise<boolean> {
  console.log(`backup: ${reason}`)
  const settings = alertSettingsOf(env)
  if (!settings) {
    console.error('backup: no mail settings, the owner was not told')
    return false
  }
  try {
    await sendAlert(settings, reason, new Date(), LOGS.container)
    return true
  } catch (error) {
    console.error(
      `backup: the mail did not go (${error instanceof Error ? error.message : 'unknown'})`,
    )
    return false
  }
}

/** One run at a time: the object named "weekly" owns the container. */
export class BackupRun extends DurableObject<BackupEnv> {
  async fetch(): Promise<Response> {
    const container = this.ctx.container
    if (!container) return new Response('no container', { status: 500 })
    if (container.running)
      return new Response('already running', { status: 409 })
    const { env, missing } = containerEnv(this.env)
    if (missing.length > 0)
      return new Response(`settings missing: ${missing.join(', ')}`, {
        status: 500,
      })
    await container.setInactivityTimeout(INACTIVITY_MS)
    container.start({
      image: container.images.base,
      instance: 'basic',
      // Postgres on port 5432, Neon's storage and R2 over https: no narrower switch exists.
      enableInternet: true,
      env,
    })
    this.ctx.waitUntil(this.watch(container))
    return new Response('started', { status: 202 })
  }

  private async watch(container: ContainerHandle): Promise<void> {
    try {
      await container.monitor()
      console.log('backup: the container finished')
    } catch (error) {
      const code = exitCodeOf(error)
      console.log(`backup: the container stopped, exit ${code ?? 'unknown'}`)
      if (code !== EXIT.failedMailed)
        await tellOwner(
          this.env,
          `The backup container stopped (exit ${code ?? 'unknown'}) without mailing: see the logs.`,
        )
    }
  }
}

async function startRun(env: BackupEnv): Promise<Response> {
  const stub = env.BACKUP_RUN.get(env.BACKUP_RUN.idFromName('weekly'))
  const answer = await stub.fetch('https://backup/start', { method: 'POST' })
  if (answer.status !== 202 && answer.status !== 409)
    await tellOwner(env, `The backup could not start: ${await answer.text()}`)
  return answer
}

/** Last week's backup should be in the bucket before this week's run starts. */
async function checkLastWeek(env: BackupEnv): Promise<void> {
  const { env: settings, missing } = containerEnv(env)
  if (missing.length > 0) return // startRun tells
  try {
    const bucket = openBucket({
      endpoint: settings.BACKUP_R2_ENDPOINT,
      bucket: settings.BACKUP_R2_BUCKET,
      accessKeyId: settings.BACKUP_R2_ACCESS_KEY_ID,
      secretAccessKey: settings.BACKUP_R2_SECRET_ACCESS_KEY,
      region: 'auto',
    })
    const keys = (await bucket.list()).map((object) => object.key)
    const note = stalenessNote(keys, new Date())
    if (note) await tellOwner(env, note)
  } catch (error) {
    await tellOwner(
      env,
      `The backup bucket could not be listed (${error instanceof Error ? error.message : 'unknown'}).`,
    )
  }
}

export default {
  async scheduled(_controller: unknown, env: BackupEnv, ctx: ExecutionContext) {
    ctx.waitUntil(
      (async () => {
        await checkLastWeek(env)
        await startRun(env)
      })(),
    )
  },

  async fetch(request: Request, env: BackupEnv): Promise<Response> {
    const route = await routeOf(request, env.BACKUP_TRIGGER_TOKEN)
    if (route === 'run') {
      const answer = await startRun(env)
      return new Response(
        answer.status === 409 ? 'already running\n' : 'started\n',
        {
          status: answer.status,
        },
      )
    }
    if (route === 'alert-test') {
      const sent = await tellOwner(
        env,
        'A test of the failure mail: nothing failed.',
      )
      return new Response(sent ? 'sent\n' : 'not sent: see the logs\n', {
        status: sent ? 200 : 502,
      })
    }
    return new Response('Not found\n', { status: 404 })
  },
}
