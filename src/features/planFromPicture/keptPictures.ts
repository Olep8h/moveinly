// The pictures of readings, kept in the browser database until their draft is used or 30 days
// pass (the server keeps the answer as long): the picture never leaves for our storage, so a
// person who closed the tab gets the draft over the same picture when they come back.
import { z } from 'zod'
import type { DoorTurns } from '#/domain'
import type {
  PlanPictureRecord,
  ProjectDatabase,
} from '#/features/projects/database'

/** As long as the server keeps the answer. */
export const KEPT_DAYS = 30
const DAY_MS = 24 * 60 * 60 * 1000

export type KeptPicture = PlanPictureRecord

const turnsSchema = z
  .record(z.string().regex(/^\d+$/), z.number().int().min(0).max(3))
  .catch({})

/** The doors turned in a kept picture's draft; none when there are none, or they cannot be read. */
export const keptTurns = (value: unknown): DoorTurns => turnsSchema.parse(value)

export function keptPicturesOf(
  database: ProjectDatabase,
  ownerId: string,
  now: () => number = Date.now,
) {
  const isFresh = (record: PlanPictureRecord) =>
    record.ownerId === ownerId && now() - record.keptAt < KEPT_DAYS * DAY_MS
  return {
    keep: async (
      record: Omit<PlanPictureRecord, 'ownerId' | 'keptAt'>,
    ): Promise<void> => {
      await database.planPictures.put({ ...record, ownerId, keptAt: now() })
    },
    /** The account's picture of a reading; null when there is none here (or it is too old). */
    get: async (id: string): Promise<KeptPicture | null> => {
      const record = await database.planPictures.get(id)
      return record && isFresh(record) ? record : null
    },
    /** Keeps the doors turned in the reading's draft; nothing when its picture is gone. */
    keepTurns: async (id: string, turns: DoorTurns): Promise<void> => {
      await database.planPictures.update(id, { turns: { ...turns } })
    },
    /** The ids of the account's kept pictures. */
    ids: async (): Promise<Set<string>> => {
      const records = await database.planPictures.toArray()
      return new Set(records.filter(isFresh).map((record) => record.id))
    },
    remove: async (id: string): Promise<void> => {
      await database.planPictures.delete(id)
    },
    /** Removes every picture of the account: it signed out, or its session ended, or it closed. */
    removeAll: async (): Promise<number> =>
      database.planPictures.where('ownerId').equals(ownerId).delete(),
    /** Removes every picture kept longer than the server keeps its answer. */
    sweep: async (): Promise<number> =>
      database.planPictures
        .where('keptAt')
        .below(now() - KEPT_DAYS * DAY_MS)
        .delete(),
  }
}
