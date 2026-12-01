// How much the product view's details add to the database (Task 2 of the catalogue page B plan):
// a row's added bytes by Postgres-like sizes, and the expected size once every product has them.
// The database must stay under 250 MB of the free plan's 512 MB before production is migrated.
import type { CatalogueRow } from './store'

export const SIZE_LIMIT_MB = 250

const MB = 1_048_576
const encoder = new TextEncoder()

/** A text value: its UTF-8 bytes and a 1-byte header (under 127 bytes) or a 4-byte one. */
function textBytes(text: string): number {
  const bytes = encoder.encode(text).length
  return bytes + (bytes < 127 ? 1 : 4)
}

export type AddedColumns = Pick<
  CatalogueRow,
  | 'images'
  | 'description'
  | 'params'
  | 'seats'
  | 'seatsSource'
  | 'mattressWidth'
>

/** The bytes the new columns add to one row. */
export function addedRowBytes(row: AddedColumns): number {
  const images = (row.images ?? []).reduce(
    (sum, url) => sum + 4 + encoder.encode(url).length,
    24,
  )
  const description = row.description == null ? 0 : textBytes(row.description)
  const params =
    4 + 1.25 * encoder.encode(JSON.stringify(row.params ?? [])).length
  const seats = row.seats == null ? 0 : 2
  const seatsSource = row.seatsSource == null ? 0 : textBytes(row.seatsSource)
  const mattress = row.mattressWidth == null ? 0 : 2
  return images + description + params + seats + seatsSource + mattress
}

/** The database's size once the added bytes are stored with the table's overhead, rounded up. */
export function expectedSizeMb(input: {
  currentMb: number
  addedBytes: number
  overhead: number
}): number {
  return Math.ceil(input.currentMb + (input.addedBytes * input.overhead) / MB)
}
