// The manifest goes into each backup, encrypted like the rest: what the dump restored to on the
// container (every table's rows) and every image's size and SHA-256. The restore check compares a
// restore with it. Counts are never printed by the job: they would sit in Workers Logs.
import { z } from 'zod'

const tableSchema = z.object({
  /** `schema.table` */
  table: z.string().min(3),
  rows: z.number().int().nonnegative(),
})

const imageSchema = z.object({
  key: z.string().min(1),
  size: z.number().int().nonnegative(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
})

export const manifestSchema = z.object({
  version: z.literal(1),
  /** The backup's folder, `2026-12-13T0517Z`. */
  folder: z.string(),
  postgres: z.object({ server: z.number().int(), client: z.number().int() }),
  /** `pg_dump --exclude-table-data` patterns: their tables are in the dump, empty. */
  dataLeftOut: z.array(z.string()),
  tables: z.array(tableSchema),
  images: z.array(imageSchema),
})

export type Manifest = z.infer<typeof manifestSchema>
export type TableRows = z.infer<typeof tableSchema>
export type ImageEntry = z.infer<typeof imageSchema>

/** psql's unaligned output of `ROW_COUNTS` (`schema.table<TAB>rows` a line). */
export function parseRowCounts(output: string): TableRows[] {
  return output
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => {
      const [table, rows, ...rest] = line.split('\t')
      const count = Number(rows)
      if (
        rest.length > 0 ||
        !table ||
        !Number.isSafeInteger(count) ||
        count < 0
      )
        throw new Error('A row count that cannot be read')
      return { table, rows: count }
    })
}

/** psql's unaligned output of `TABLE_NAMES`, one `schema.table` a line. */
export const parseTableNames = (output: string): string[] =>
  output
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')

export interface TableDifference {
  table: string
  expected: number | null
  found: number | null
}

/** Tables whose rows differ, or that are only on one side. Empty when the restore is the backup. */
export function compareTables(
  expected: readonly TableRows[],
  found: readonly TableRows[],
): TableDifference[] {
  const want = new Map(expected.map((t) => [t.table, t.rows]))
  const have = new Map(found.map((t) => [t.table, t.rows]))
  const names = [...new Set([...want.keys(), ...have.keys()])].sort()
  return names
    .map((table) => ({
      table,
      expected: want.get(table) ?? null,
      found: have.get(table) ?? null,
    }))
    .filter((d) => d.expected !== d.found)
}

/** The tables of one side that the other lacks (names only). */
export function missingTables(
  production: readonly string[],
  restored: readonly string[],
): { notRestored: string[]; notInProduction: string[] } {
  const prod = new Set(production)
  const rest = new Set(restored)
  return {
    notRestored: production.filter((t) => !rest.has(t)).sort(),
    notInProduction: restored.filter((t) => !prod.has(t)).sort(),
  }
}

export interface ImageCheck {
  missing: number
  differing: number
  extra: number
}

/** The unpacked images against the manifest: none missing, none changed, none unexpected. */
export function compareImages(
  expected: readonly ImageEntry[],
  found: readonly ImageEntry[],
): ImageCheck {
  const have = new Map(found.map((image) => [image.key, image]))
  let missing = 0
  let differing = 0
  for (const image of expected) {
    const got = have.get(image.key)
    if (!got) missing++
    else if (got.size !== image.size || got.sha256 !== image.sha256) differing++
  }
  const want = new Set(expected.map((image) => image.key))
  const extra = found.filter((image) => !want.has(image.key)).length
  return { missing, differing, extra }
}
