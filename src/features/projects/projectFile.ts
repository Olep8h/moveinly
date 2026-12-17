// A project as a file: for backup, and for moving a plan to another browser or device.
import { z } from 'zod'
import { PlanParseError, parsePlan, repairPlan } from '#/domain'
import { cleanProjectName } from './repository'
import type { PlanDocument } from '#/domain'

const PROJECT_FILE_FORMAT = 'moveinly-project'
const PROJECT_FILE_VERSION = 1
/** A plan is a few hundred kilobytes; with its image in it, a file can reach several megabytes. */
export const MAX_PROJECT_FILE_BYTES = 10 * 1024 * 1024
/** A plan image larger than this is left out of the file: as text it would be a third larger still. */
export const MAX_EMBEDDED_IMAGE_BYTES = 5 * 1024 * 1024

/** The plan image inside a project file: its name, its media type and its bytes in base64. */
export interface ProjectFileImage {
  name: string
  type: string
  data: string
}

const projectFileSchema = z.object({
  format: z.literal(PROJECT_FILE_FORMAT),
  formatVersion: z.number().int().positive(),
  name: z.string().optional(),
  plan: z.unknown().optional(),
  // A broken image is no reason to refuse the plan: the file is then read as one without an image.
  image: z
    .object({ name: z.string(), type: z.string(), data: z.string().min(1) })
    .optional()
    .catch(undefined),
})

export type ProjectFileRejection =
  | 'too-large'
  | 'not-json'
  | 'not-a-project'
  /** Written by a newer version of the app than this one. */
  | 'newer-version'
  | 'invalid-plan'

export type ParsedProjectFile =
  | {
      ok: true
      /** `image` is there when the file carries the plan image; only then does the plan keep its `underlay`. */
      project: { name: string; plan: PlanDocument; image?: ProjectFileImage }
      /** How many things the file described that cannot be on a plan, and were left out. */
      removed: number
    }
  | { ok: false; reason: ProjectFileRejection }

/**
 * The text of a project file. With `image` the file is a complete copy: the plan keeps the placement
 * and scale of its image. Without it (no image, or one too large to embed) the plan is written
 * without its `underlay`. `exportedAt` is milliseconds since the epoch.
 */
export function serializeProject(
  project: { name: string; plan: PlanDocument },
  exportedAt: number,
  image?: ProjectFileImage,
): string {
  const { underlay, ...rest } = project.plan
  const plan = image && underlay ? project.plan : rest
  return JSON.stringify(
    {
      format: PROJECT_FILE_FORMAT,
      formatVersion: PROJECT_FILE_VERSION,
      name: project.name,
      exportedAt: new Date(exportedAt).toISOString(),
      plan,
      ...(image && underlay ? { image } : {}),
    },
    null,
    2,
  )
}

function readPlan(
  input: unknown,
  keepUnderlay: boolean,
): { plan: PlanDocument; removed: number } | ProjectFileRejection {
  try {
    const parsed = parsePlan(input)
    const { underlay: _underlay, ...withoutImage } = parsed
    // A file can describe things that cannot be (a door wider than its wall, walls that cross):
    // take those out rather than open a plan that does not work.
    return repairPlan(keepUnderlay ? parsed : withoutImage)
  } catch (error) {
    if (!(error instanceof PlanParseError)) throw error
    return error.code === 'unsupported-version'
      ? 'newer-version'
      : 'invalid-plan'
  }
}

/**
 * Reads a project file. Accepts what `serializeProject` writes and, for convenience,
 * a bare plan document. `byteLength` is the size of the file, when known.
 */
export function parseProjectFile(
  text: string,
  byteLength: number = text.length,
): ParsedProjectFile {
  if (byteLength > MAX_PROJECT_FILE_BYTES)
    return { ok: false, reason: 'too-large' }

  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return { ok: false, reason: 'not-json' }
  }
  if (typeof json !== 'object' || json === null || Array.isArray(json))
    return { ok: false, reason: 'not-a-project' }

  const isBarePlan = 'schemaVersion' in json
  const file = projectFileSchema.safeParse(json)
  if (!file.success && !isBarePlan)
    return { ok: false, reason: 'not-a-project' }
  if (file.success && file.data.formatVersion > PROJECT_FILE_VERSION)
    return { ok: false, reason: 'newer-version' }

  const image = file.success ? file.data.image : undefined
  const read = readPlan(
    file.success ? file.data.plan : json,
    image !== undefined,
  )
  if (typeof read === 'string') return { ok: false, reason: read }
  const { plan, removed } = read
  return {
    ok: true,
    removed,
    project: {
      name: cleanProjectName(file.success ? (file.data.name ?? '') : ''),
      plan,
      // Only an image the plan actually uses is of any interest.
      ...(image && plan.underlay ? { image } : {}),
    },
  }
}

/** A name as a part of a file's name: "Byt Žižkov" is "byt-zizkov"; empty when nothing of it can be. */
export function fileSlug(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * A file name for a project: its name in lower case, with letters and digits kept (of any script)
 * and everything else turned into dashes. Accents of Latin letters are dropped.
 */
export function projectFileName(name: string): string {
  return `${fileSlug(name) || 'project'}.moveinly.json`
}
