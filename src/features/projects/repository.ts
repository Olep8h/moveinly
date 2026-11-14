import type { PlanDocument } from '#/domain'

/** One apartment: a named plan with the times it was created and last changed (milliseconds since the epoch). */
export interface Project {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  plan: PlanDocument
}

/**
 * A project as it comes out of storage. `plan` is null when the stored document cannot be read
 * (damaged, or written by a newer version of the app): the project is still listed, so that
 * the user can see it exists and delete it, but it cannot be opened.
 */
export interface StoredProject extends Omit<Project, 'plan'> {
  plan: PlanDocument | null
  /** Why there is no plan: written by a newer version of the app, or not a valid plan at all. */
  problem: 'newer-version' | 'damaged' | null
}

/**
 * Where projects are kept. In Phase 1 that is the browser (IndexedDB); a server implementation
 * replaces it in Phase 2. The editor and the project list only know this interface.
 */
export interface ProjectRepository {
  /** All projects, the most recently changed first. */
  list: () => Promise<StoredProject[]>
  get: (id: string) => Promise<StoredProject | null>
  create: (input: { name: string; plan?: PlanDocument }) => Promise<Project>
  /**
   * Stores the project as it is now, in one write: its name and plan. Rejects, and leaves the stored
   * copy alone, when the plan is not a valid document. A project deleted in the meantime is stored again:
   * what the user has open is not thrown away.
   */
  save: (project: Omit<Project, 'updatedAt'>) => Promise<void>
  /**
   * Stores a project only if the stored copy is still the one the caller looked at: `expectedUpdatedAt`
   * is its `updatedAt` then, or null for "there was none". Checked and written in one step, so a save
   * made in between is never overwritten. Resolves to the new `updatedAt`, or null when nothing was written.
   */
  replaceIfUnchanged: (
    project: Omit<Project, 'updatedAt'>,
    expectedUpdatedAt: number | null,
  ) => Promise<number | null>
  /** Renames a project that is not open in an editor. A blank or unchanged name changes nothing. */
  rename: (id: string, name: string) => Promise<void>
  /** Copies a project, including its plan image. Resolves to null when there is nothing to copy. */
  duplicate: (id: string, name: string) => Promise<Project | null>
  /** Deletes a project and its plan image. */
  remove: (id: string) => Promise<void>
  /** The name and the plan exactly as stored, also when the plan cannot be read: for a rescue copy. */
  getRaw: (id: string) => Promise<{ name: string; plan: unknown } | null>
  /**
   * Deletes plan images that no project points at and that were added before `olderThan`
   * (milliseconds since the epoch). Images listed in `keep` stay: those are the ones that unsaved work,
   * put aside when a page was left, still points at. Resolves to how many were deleted.
   */
  sweepImages: (
    olderThan: number,
    keep?: ReadonlyArray<string>,
  ) => Promise<number>
}

export const MAX_PROJECT_NAME_LENGTH = 80

/** A name as it is stored: trimmed, not longer than the limit. Empty when nothing is left. */
export function cleanProjectName(name: string): string {
  return name.trim().slice(0, MAX_PROJECT_NAME_LENGTH)
}
