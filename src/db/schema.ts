import { sql } from 'drizzle-orm'
import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core'
import type { PlanDocument } from '#/domain'

/**
 * A project of a signed-in user: one apartment, its plan as a document.
 * Design: docs/superpowers/specs/2026-11-14-phase-2-projects-in-the-cloud-design.md
 */
export const projects = pgTable(
  'projects',
  {
    /** Made in the browser, so that a local project keeps its id when it moves to an account. */
    id: uuid('id').primaryKey(),
    /** The id the auth service gives the user. */
    ownerId: text('owner_id').notNull(),
    name: text('name').notNull(),
    /** Always the output of `parsePlan`. */
    plan: jsonb('plan').$type<PlanDocument>().notNull(),
    schemaVersion: integer('schema_version').notNull(),
    /** Goes up by one with every accepted write: a write made from an older revision is refused. */
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .default(sql`now()`),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .default(sql`now()`),
    /** Deleting hides a project; it is removed for good later. */
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [
    index('projects_owner_updated_idx').on(table.ownerId, table.updatedAt),
  ],
)

export type ProjectRow = typeof projects.$inferSelect
