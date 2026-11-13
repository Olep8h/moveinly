import Dexie from 'dexie'
import type { EntityTable } from 'dexie'

/** A project as stored. `plan` is whatever version was written: it goes through `parsePlan` on the way out. */
export interface ProjectRecord {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  plan: unknown
}

/** A plan image (underlay) as stored. */
export interface ImageRecord {
  id: string
  blob: Blob
  /** File name, shown to the user. */
  name: string
  width: number
  height: number
  /** When the image was stored, in milliseconds since the epoch. Absent on the oldest records. */
  addedAt?: number
}

export type ProjectDatabase = Dexie & {
  projects: EntityTable<ProjectRecord, 'id'>
  images: EntityTable<ImageRecord, 'id'>
}

export const PROJECT_DATABASE_NAME = 'moveinly'

/**
 * The browser database of the app. Version numbers here are about tables and indexes;
 * the shape of a plan has its own version inside the document (`schemaVersion`).
 */
export function createProjectDatabase(
  name: string = PROJECT_DATABASE_NAME,
): ProjectDatabase {
  const database = new Dexie(name) as ProjectDatabase
  database.version(1).stores({
    projects: 'id, updatedAt',
    images: 'id',
  })
  return database
}
