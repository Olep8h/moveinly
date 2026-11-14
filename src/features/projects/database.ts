import Dexie from 'dexie'
import type { EntityTable } from 'dexie'
import type { SyncState } from './cloud/sync'

/** A project as stored. `plan` is whatever version was written: it goes through `parsePlan` on the way out. */
export interface ProjectRecord {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  plan: unknown
}

/**
 * A plan image (underlay) as stored: its bytes and its media type.
 * Bytes rather than a Blob, because Safari refuses to put a Blob into IndexedDB in some
 * modes (private windows among them). `blob` is how the first version stored it; such
 * records are still read.
 */
export interface ImageRecord {
  id: string
  data?: ArrayBuffer
  type?: string
  blob?: Blob
  /** File name, shown to the user. */
  name: string
  width: number
  height: number
  /** When the image was stored, in milliseconds since the epoch. Absent on the oldest records. */
  addedAt?: number
  /** The account this image has been sent to (see cloud/imageSync.ts). A copy of an image starts without it. */
  uploadedBy?: string
  /** The account whose server would not have this image: it is not offered again. */
  refusedBy?: string
}

export type ProjectDatabase = Dexie & {
  projects: EntityTable<ProjectRecord, 'id'>
  images: EntityTable<ImageRecord, 'id'>
  /** What this browser knows about each project's copy in the account (see cloud/sync.ts). */
  sync: EntityTable<SyncState, 'id'>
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
  // Version 2: projects can be kept in an account as well.
  database.version(2).stores({ sync: 'id' })
  return database
}
