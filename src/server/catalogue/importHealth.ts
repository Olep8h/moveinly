// When a nightly catalogue run must fail the GitHub job, so that GitHub e-mails the owner
// (task 9, 2026-12-01). Pure rules over a shop's run as the log `catalogue_imports` holds it and
// the shop's previous complete run (`lastRuns` in importRuns.ts reads both).
//
// The generic parts (`Alert`, `sharpDrop`, `healthSummary`) are meant for the other nightly jobs
// too (the style scores job: styleHealth.ts): a job works out its own alerts, prints
// `healthSummary` per unit and sets `process.exitCode = 1` when any unit has one.

export interface Alert {
  /** A short name, stable for a reader of the log. */
  rule: string
  message: string
}

/**
 * Something the owner should know early that is not wrong yet: printed in the summary and as a
 * GitHub Actions annotation, never a reason to fail the job.
 */
export type Warning = Alert

/** The whole database over this size raises `database-size` (Neon's free plan holds 512 MB). */
export const DATABASE_WARN_AT_MB = 300

/**
 * `database-size`: the whole database is over `warnAtMb`, so there is time to act before 512 MB.
 * `mb` is `databaseSizeMb`'s answer, rounded to 0.1 MB, so "over 300" means 300.1 MB or more.
 */
export function databaseSizeWarning(
  mb: number,
  { warnAtMb = DATABASE_WARN_AT_MB }: { warnAtMb?: number } = {},
): Warning | null {
  if (mb <= warnAtMb) return null
  return {
    rule: 'database-size',
    message: `the database holds ${mb} MB, over ${warnAtMb} MB (the free plan ends at 512 MB)`,
  }
}

/** `database-size-unread`: the size was not read, so this run did not check it. */
export function databaseSizeUnreadWarning(reason: string): Warning {
  return {
    rule: 'database-size-unread',
    message: `the database size was not read: ${reason}`,
  }
}

/** A workflow command's data, escaped as GitHub Actions reads it. */
function escapeData(value: string): string {
  return value
    .replaceAll('%', '%25')
    .replaceAll('\r', '%0D')
    .replaceAll('\n', '%0A')
}

/** A workflow command's property value (`title=`): the data escapes, and `:` and `,`. */
function escapeProperty(value: string): string {
  return escapeData(value).replaceAll(':', '%3A').replaceAll(',', '%2C')
}

/** The line that makes GitHub Actions show a warning on the run's page. */
export function warningAnnotation(warning: Warning): string {
  return `::warning title=${escapeProperty(warning.rule)}::${escapeData(warning.message)}`
}

/** A run as `catalogue_imports` logs it: only what the rules read. */
export interface LoggedRun {
  startedAt: Date
  /** The feed was read to its end without an error. */
  complete: boolean
  seen: number
  created: number
  changed: number
  /** The store saw under half of the shop's products and removed nothing. */
  suspicious: boolean
  error: string | null
}

/** A complete run that saw fewer than this share of the previous complete run's products. */
export const MAX_DROP = 0.3
/**
 * A shop this large always has some price, stock or name that moves overnight; a smaller one may
 * honestly be quiet.
 */
export const QUIET_MIN_SEEN = 500
/**
 * Two quiet runs make `stale` only when they started at least this far apart: nightly runs, not a
 * nightly and a manual one on the same day (which see the same feed).
 */
export const STALE_MIN_GAP_MS = 20 * 60 * 60 * 1000

/** `now` is below `before` by more than `share` of it. */
export function sharpDrop(now: number, before: number, share: number): boolean {
  return before > 0 && now < before * (1 - share)
}

/**
 * A complete run of a large shop in which no product was new and none changed. `changed` counts a
 * product whose price, old price, stock, name or any other stored column moved, so a quiet run
 * also means no new price. (The run does not count price changes alone.)
 */
function isQuiet(run: LoggedRun): boolean {
  return (
    run.complete &&
    run.seen >= QUIET_MIN_SEEN &&
    run.created + run.changed === 0
  )
}

/**
 * The alerts of one shop's run:
 * - `failed`: the run threw (the feed did not answer, broke off, the database failed);
 * - `not-logged`: it did not throw, yet the log has no row for it;
 * - `error` / `incomplete`: the logged run has an error, or did not read the feed to its end;
 * - `suspicious`: the store's own rule (under half of the shop's products, nothing removed);
 * - `drop`: a complete run saw over 30% fewer products than the previous complete run (not when
 *   the owner accepted the shrink for this run: `acceptedShrink`, then the store removed the rest);
 * - `stale`: this and the previous complete run were both quiet (`isQuiet`) and started at least
 *   20 hours apart. Two runs, not one: a shop's feed may skip a night; two quiet nights in a row
 *   mean the feed stopped moving. A second run on the same day (a manual start) sees the same
 *   feed and is quiet by right, hence the gap; such a run delays the alert by a night at most.
 */
export function importAlerts(input: {
  /** The message of what the run threw, if it did. */
  threw?: string
  /** This run as logged, null when the log has no row for it. */
  run: LoggedRun | null
  /** The shop's latest complete run before this one. */
  previous: LoggedRun | null
  /** The owner accepted that the shop shrank, for this run only (`CATALOGUE_ACCEPT_SHRINK`). */
  acceptedShrink?: boolean
}): Alert[] {
  const { threw, run, previous, acceptedShrink = false } = input
  if (threw !== undefined)
    return [{ rule: 'failed', message: `the run threw: ${threw}` }]
  if (!run)
    return [
      {
        rule: 'not-logged',
        message: 'the run has no row in catalogue_imports',
      },
    ]
  const alerts: Alert[] = []
  if (run.error !== null)
    alerts.push({ rule: 'error', message: `the run logged: ${run.error}` })
  else if (!run.complete)
    alerts.push({
      rule: 'incomplete',
      message: 'the feed was not read to its end',
    })
  if (run.suspicious)
    alerts.push({
      rule: 'suspicious',
      message: `saw ${run.seen}, under half of the shop's products; nothing was removed`,
    })
  if (
    !acceptedShrink &&
    run.complete &&
    previous?.complete &&
    sharpDrop(run.seen, previous.seen, MAX_DROP)
  )
    alerts.push({
      rule: 'drop',
      message: `saw ${run.seen}, the previous complete run ${previous.seen} (more than ${MAX_DROP * 100}% fewer)`,
    })
  if (
    isQuiet(run) &&
    previous &&
    isQuiet(previous) &&
    run.startedAt.getTime() - previous.startedAt.getTime() >= STALE_MIN_GAP_MS
  )
    alerts.push({
      rule: 'stale',
      message: `nothing new or changed among ${run.seen} products, two complete runs in a row: is the feed stuck?`,
    })
  return alerts
}

/** A shop with a feed address and no complete run for longer than this is `overdue`. */
export const OVERDUE_AFTER_MS = 48 * 60 * 60 * 1000

/**
 * `overdue`: the shop's feed address is set (the caller checks only such shops), yet its last
 * complete run started over 48 hours ago; a shop that never completed one counts from its first
 * logged run. Every failed night already raises `failed`; this says it has gone on for days.
 */
export function overdueAlerts(input: {
  now: Date
  /** The start of the shop's latest complete run (this run's, when it completed). */
  lastCompleteAt: Date | null
  /** The start of the shop's first logged run. */
  firstRunAt: Date | null
}): Alert[] {
  const { now, lastCompleteAt, firstRunAt } = input
  const since = lastCompleteAt ?? firstRunAt
  if (since === null || now.getTime() - since.getTime() <= OVERDUE_AFTER_MS)
    return []
  const hours = OVERDUE_AFTER_MS / (60 * 60 * 1000)
  return [
    {
      rule: 'overdue',
      message:
        lastCompleteAt === null
          ? `no complete run since the first run on ${since.toISOString()} (over ${hours} hours)`
          : `no complete run since ${since.toISOString()} (over ${hours} hours)`,
    },
  ]
}

/** What became of one shop in a night's job. */
export type ShopOutcome =
  | { shop: string; alerts: Alert[] }
  /** Its feed variable (`skipped`) is not set. */
  | { shop: string; skipped: string }

/**
 * The job's summary: a line per shop, skipped ones too, then a line per warning. The job fails
 * when a shop has an alert, or when no shop was imported at all (no feed address is set: a run
 * that did nothing is not a green run); warnings never fail it.
 */
export function importJobHealth(
  outcomes: ShopOutcome[],
  warnings: Warning[] = [],
): {
  summary: string
  alerted: string[]
  failed: boolean
} {
  const lines: string[] = []
  const alerted: string[] = []
  let imported = 0
  for (const outcome of outcomes) {
    if ('skipped' in outcome) {
      lines.push(`${outcome.shop}: skipped, ${outcome.skipped} is not set`)
      continue
    }
    imported++
    lines.push(healthSummary(outcome.shop, outcome.alerts))
    if (outcome.alerts.length > 0) alerted.push(outcome.shop)
  }
  if (imported === 0) lines.push('no shop was imported: no feed address is set')
  for (const warning of warnings)
    lines.push(`WARNING ${warning.rule}: ${warning.message}`)
  return {
    summary: lines.join('\n'),
    alerted,
    failed: imported === 0 || alerted.length > 0,
  }
}

/**
 * The shops named in `CATALOGUE_ACCEPT_SHRINK` (`<shop id>[,<shop id>]`): for them, this run
 * removes the products it did not see even when it saw under half (`finishRun`). A name that is
 * not a shop throws, so a typo does not leave the alert on while the owner thinks it is settled.
 */
export function acceptedShrinks<TId extends string>(
  value: string | undefined,
  shops: readonly TId[],
): Set<TId> {
  const accepted = new Set<TId>()
  for (const name of (value ?? '').split(',')) {
    const id = name.trim()
    if (id === '') continue
    const shop = shops.find((known) => known === id)
    if (shop === undefined)
      throw new Error(`CATALOGUE_ACCEPT_SHRINK: unknown shop "${id}"`)
    accepted.add(shop)
  }
  return accepted
}

/** One unit's lines for the job's log: `<unit>: ok`, or `ALERT` and a line per alert. */
export function healthSummary(unit: string, alerts: Alert[]): string {
  if (alerts.length === 0) return `${unit}: ok`
  return [
    `${unit}: ALERT`,
    ...alerts.map((alert) => `  - ${alert.rule}: ${alert.message}`),
  ].join('\n')
}
