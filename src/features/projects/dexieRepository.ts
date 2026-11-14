import { PlanParseError, createEmptyPlan, createId, parsePlan } from '#/domain'
import { cleanProjectName } from './repository'
import type { ProjectDatabase, ProjectRecord } from './database'
import type { Project, ProjectRepository, StoredProject } from './repository'

/** Reads the stored plan with the current version of the app; without a plan when it cannot be read. */
function toStoredProject(record: ProjectRecord): StoredProject {
  try {
    return { ...record, plan: parsePlan(record.plan), problem: null }
  } catch (error) {
    if (!(error instanceof PlanParseError)) throw error
    return {
      ...record,
      plan: null,
      problem:
        error.code === 'unsupported-version' ? 'newer-version' : 'damaged',
    }
  }
}

/** The id of the plan image a stored (possibly unreadable) plan points at. */
function underlayImageId(plan: unknown): string | null {
  const underlay = (plan as { underlay?: { imageId?: unknown } } | null)
    ?.underlay
  return typeof underlay?.imageId === 'string' ? underlay.imageId : null
}

/** Projects in the browser's IndexedDB. */
export function createDexieRepository(
  database: ProjectDatabase,
  options: { now?: () => number } = {},
): ProjectRepository {
  const clock = options.now ?? Date.now
  // Never the same time twice from one page: `updatedAt` is how a later change is told from an
  // earlier one, and two saves within a millisecond must not look like one.
  let last = 0
  const now = () => (last = Math.max(clock(), last + 1))
  const { projects, images } = database

  return {
    list: async () => {
      const records = await projects.orderBy('updatedAt').reverse().toArray()
      return records.map(toStoredProject)
    },

    get: async (id) => {
      const record = await projects.get(id)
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
      await projects.add(project)
      return project
    },

    save: async (project) => {
      // Never store what could not be opened again: this throws for an invalid plan.
      const plan = parsePlan(project.plan)
      // One write, with nothing read first: it also goes through while the page is being left.
      await projects.put({
        id: project.id,
        name: cleanProjectName(project.name) || project.name,
        createdAt: project.createdAt,
        updatedAt: now(),
        plan,
      })
    },

    replaceIfUnchanged: (project, expectedUpdatedAt) => {
      const plan = parsePlan(project.plan)
      return database.transaction('rw', projects, async () => {
        const stored = await projects.get(project.id)
        if ((stored?.updatedAt ?? null) !== expectedUpdatedAt) return null
        const updatedAt = Math.max(now(), (stored?.updatedAt ?? 0) + 1)
        await projects.put({
          id: project.id,
          name: cleanProjectName(project.name) || project.name,
          createdAt: project.createdAt,
          updatedAt,
          plan,
        })
        return updatedAt
      })
    },

    rename: async (id, name) => {
      const cleaned = cleanProjectName(name)
      if (cleaned === '') return
      await projects
        .where('id')
        .equals(id)
        .modify((record) => {
          // The time of the last change to the plan is left alone: unsaved work put aside for this
          // project is compared with it, and a rename must not make that work look old.
          record.name = cleaned
        })
    },

    duplicate: (id, name) =>
      database.transaction('rw', projects, images, async () => {
        const record = await projects.get(id)
        const original = record ? toStoredProject(record) : null
        if (!original?.plan) return null

        let { plan } = original
        const image = plan.underlay
          ? await images.get(plan.underlay.imageId)
          : undefined
        if (plan.underlay && image) {
          // The copy gets its own image, so that deleting either project leaves the other whole.
          const imageId = createId()
          await images.add({
            ...image,
            id: imageId,
            addedAt: now(),
            // A copy is a new image: no account has it yet.
            uploadedBy: undefined,
            refusedBy: undefined,
          })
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
        await projects.add(copy)
        return copy
      }),

    remove: (id) =>
      database.transaction('rw', projects, images, async () => {
        const record = await projects.get(id)
        if (!record) return
        // Read the image id from the raw document: an unreadable project must still clean up after itself.
        const imageId = underlayImageId(record.plan)
        if (imageId !== null) await images.delete(imageId)
        await projects.delete(id)
      }),

    getRaw: async (id) => {
      const record = await projects.get(id)
      return record ? { name: record.name, plan: record.plan } : null
    },

    sweepImages: (olderThan, keep = []) =>
      database.transaction('rw', projects, images, async () => {
        const used = new Set<string>(keep)
        await projects.each((record) => {
          const imageId = underlayImageId(record.plan)
          if (imageId !== null) used.add(imageId)
        })
        return images
          .filter(
            (image) => !used.has(image.id) && (image.addedAt ?? 0) < olderThan,
          )
          .delete()
      }),
  }
}
