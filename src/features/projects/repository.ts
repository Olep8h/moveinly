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
  /** Stores a new version of the plan. Rejects when the project does not exist. */
  savePlan: (id: string, plan: PlanDocument) => Promise<void>
  rename: (id: string, name: string) => Promise<void>
  /** Copies a project, including its plan image. Resolves to null when there is nothing to copy. */
  duplicate: (id: string, name: string) => Promise<Project | null>
  /** Deletes a project and its plan image. */
  remove: (id: string) => Promise<void>
}

export const MAX_PROJECT_NAME_LENGTH = 80

/** A name as it is stored: trimmed, not longer than the limit. Empty when nothing is left. */
export function cleanProjectName(name: string): string {
  return name.trim().slice(0, MAX_PROJECT_NAME_LENGTH)
}
