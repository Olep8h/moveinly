import { PlanParseError, createEmptyPlan, createId, parsePlan } from '#/domain'
import { cleanProjectName } from './repository'
import type { PlanDocument } from '#/domain'
import type { ProjectDatabase, ProjectRecord } from './database'
import type { Project, ProjectRepository, StoredProject } from './repository'

/** Reads the stored plan with the current version of the app; null when it cannot be read. */
function toStoredProject(record: ProjectRecord): StoredProject {
  let plan: PlanDocument | null
  try {
    plan = parsePlan(record.plan)
  } catch (error) {
    if (!(error instanceof PlanParseError)) throw error
    plan = null
  }
  return { ...record, plan }
}

/** Projects in the browser's IndexedDB. */
export function createDexieRepository(
  database: ProjectDatabase,
  options: { now?: () => number } = {},
): ProjectRepository {
  const now = options.now ?? Date.now

  return {
    list: async () => {
      const records = await database.projects
        .orderBy('updatedAt')
        .reverse()
        .toArray()
      return records.map(toStoredProject)
    },

    get: async (id) => {
      const record = await database.projects.get(id)
      return record ? toStoredProject(record) : null
    },

    create: async ({ name, plan }) => {
      const time = now()
      const project: Project = {
        id: createId(),
        name: cleanProjectName(name),
        createdAt: time,
        updatedAt: time,
        plan: plan ?? createEmptyPlan(),
      }
      await database.projects.add(project)
      return project
    },

    savePlan: async (id, plan) => {
      const updated = await database.projects.update(id, {
        plan,
        updatedAt: now(),
      })
      if (updated === 0) throw new Error(`Project "${id}" does not exist`)
    },

    rename: async (id, name) => {
      const cleaned = cleanProjectName(name)
      if (cleaned === '') return
      await database.projects.update(id, { name: cleaned, updatedAt: now() })
    },

    duplicate: (id, name) =>
      database.transaction(
        'rw',
        database.projects,
        database.images,
        async () => {
          const record = await database.projects.get(id)
          const original = record ? toStoredProject(record) : null
          if (!original?.plan) return null

          let { plan } = original
          const image = plan.underlay
            ? await database.images.get(plan.underlay.imageId)
            : undefined
          if (plan.underlay && image) {
            // The copy gets its own image, so that deleting either project leaves the other whole.
            const imageId = createId()
            await database.images.add({ ...image, id: imageId })
            plan = { ...plan, underlay: { ...plan.underlay, imageId } }
          }

          const time = now()
          const copy: Project = {
            id: createId(),
            name: cleanProjectName(name) || original.name,
            createdAt: time,
            updatedAt: time,
            plan,
          }
          await database.projects.add(copy)
          return copy
        },
      ),

    remove: (id) =>
      database.transaction(
        'rw',
        database.projects,
        database.images,
        async () => {
          const record = await database.projects.get(id)
          if (!record) return
          // Read the image id from the raw document: an unreadable project must still clean up after itself.
          const underlay = (
            record.plan as { underlay?: { imageId?: unknown } } | null
          )?.underlay
          if (typeof underlay?.imageId === 'string')
            await database.images.delete(underlay.imageId)
          await database.projects.delete(id)
        },
      ),
  }
}
