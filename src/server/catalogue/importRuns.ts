// Reads the import log `catalogue_imports` for the nightly health check (importHealth.ts).
import { and, desc, eq, gte, lt, sql } from 'drizzle-orm'
import { catalogueImports } from '#/db/schema'
import type { ProjectsDb } from '#/server/projects/store'
import type { LoggedRun } from './importHealth'
import type { ShopId } from './types'

const columns = {
  startedAt: catalogueImports.startedAt,
  complete: catalogueImports.complete,
  seen: catalogueImports.seen,
  created: catalogueImports.created,
  changed: catalogueImports.changed,
  suspicious: catalogueImports.suspicious,
  error: catalogueImports.error,
}

/**
 * A shop's run that started at `since` or later (the latest, null when none was logged), its
 * latest complete run that started before `since`, and when its latest complete run (this one
 * included) and its first logged run started (for `overdueAlerts`).
 */
export async function lastRuns(
  db: ProjectsDb,
  shop: ShopId,
  since: Date,
): Promise<{
  run: LoggedRun | null
  previous: LoggedRun | null
  lastCompleteAt: Date | null
  firstRunAt: Date | null
}> {
  const runs = await db
    .select(columns)
    .from(catalogueImports)
    .where(
      and(
        eq(catalogueImports.shop, shop),
        gte(catalogueImports.startedAt, since),
      ),
    )
    .orderBy(desc(catalogueImports.startedAt))
    .limit(1)
  const previousRuns = await db
    .select(columns)
    .from(catalogueImports)
    .where(
      and(
        eq(catalogueImports.shop, shop),
        eq(catalogueImports.complete, true),
        lt(catalogueImports.startedAt, since),
      ),
    )
    .orderBy(desc(catalogueImports.startedAt))
    .limit(1)
  // `mapWith` reads the aggregate as the column is read (text from one driver, a Date from another).
  const [times] = await db
    .select({
      lastCompleteAt:
        sql<Date | null>`max(${catalogueImports.startedAt}) filter (where ${catalogueImports.complete})`.mapWith(
          catalogueImports.startedAt,
        ),
      firstRunAt: sql<Date | null>`min(${catalogueImports.startedAt})`.mapWith(
        catalogueImports.startedAt,
      ),
    })
    .from(catalogueImports)
    .where(eq(catalogueImports.shop, shop))
  return {
    run: runs.at(0) ?? null,
    previous: previousRuns.at(0) ?? null,
    lastCompleteAt: times.lastCompleteAt,
    firstRunAt: times.firstRunAt,
  }
}
