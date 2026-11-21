// Bringing a project file into this browser: read it, store its plan image, create the project.
import { imageFileOf } from './download'
import { MAX_PROJECT_FILE_BYTES, parseProjectFile } from './projectFile'
import type { PlanDocument } from '#/domain'
import type { UnderlayImageStore } from '#/features/editor/underlay/imageStore'
import type { ProjectFileImage, ProjectFileRejection } from './projectFile'
import type { Project, ProjectRepository } from './repository'

/**
 * The plan of an imported project, with its image stored in this browser. If the image cannot
 * be stored (not an image after all, no room), the plan comes in without it.
 */
async function withImportedImage(
  project: { plan: PlanDocument; image?: ProjectFileImage },
  images: UnderlayImageStore,
): Promise<PlanDocument> {
  const { underlay, ...plan } = project.plan
  if (!underlay || !project.image) return plan
  try {
    const added = await images.add(imageFileOf(project.image))
    return added.ok
      ? { ...plan, underlay: { ...underlay, imageId: added.image.id } }
      : plan
  } catch {
    return plan
  }
}

export type ImportResult =
  | {
      ok: true
      project: Project
      /** How many things of the plan could not be kept (see `repairPlan`). */
      removed: number
    }
  | { ok: false; reason: ProjectFileRejection }

/** Creates a project from a file the user picked. `defaultName` is for a file that gives none. */
export async function importProjectFile(
  file: File,
  storage: { repository: ProjectRepository; images: UnderlayImageStore },
  defaultName: string,
): Promise<ImportResult> {
  // Checked before the file is read: something huge is not a plan.
  const parsed =
    file.size > MAX_PROJECT_FILE_BYTES
      ? ({ ok: false, reason: 'too-large' } as const)
      : parseProjectFile(await file.text(), file.size)
  if (!parsed.ok) return parsed
  const project = await storage.repository.create({
    // A file without a name (a bare plan) is called after the file.
    name:
      parsed.project.name ||
      file.name.replace(/(\.moveinly)?\.json$/i, '') ||
      defaultName,
    plan: await withImportedImage(parsed.project, storage.images),
  })
  return { ok: true, project, removed: parsed.removed }
}
