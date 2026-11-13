// A project as a file: for backup, and for moving a plan to another browser or device.
import { z } from 'zod'
import { PlanParseError, parsePlan, repairPlan } from '#/domain'
import { cleanProjectName } from './repository'
import type { PlanDocument } from '#/domain'

const PROJECT_FILE_FORMAT = 'moveinly-project'
const PROJECT_FILE_VERSION = 1
/** A plan is a few hundred kilobytes at most; anything much larger is some other file. */
export const MAX_PROJECT_FILE_BYTES = 10 * 1024 * 1024

const projectFileSchema = z.object({
  format: z.literal(PROJECT_FILE_FORMAT),
  formatVersion: z.number().int().positive(),
  name: z.string().optional(),
  plan: z.unknown().optional(),
})

export type ProjectFileRejection =
  | 'too-large'
  | 'not-json'
  | 'not-a-project'
  /** Written by a newer version of the app than this one. */
  | 'newer-version'
  | 'invalid-plan'

export type ParsedProjectFile =
  | { ok: true; project: { name: string; plan: PlanDocument } }
  | { ok: false; reason: ProjectFileRejection }

/**
 * The text of a project file. The plan image is left out: it is a picture the user already has,
 * and it would make the file many times larger. `exportedAt` is milliseconds since the epoch.
 */
export function serializeProject(
  project: { name: string; plan: PlanDocument },
  exportedAt: number,
): string {
  const { underlay: _underlay, ...plan } = project.plan
  return JSON.stringify(
    {
      format: PROJECT_FILE_FORMAT,
      formatVersion: PROJECT_FILE_VERSION,
      name: project.name,
      exportedAt: new Date(exportedAt).toISOString(),
      plan,
    },
    null,
    2,
  )
}

function readPlan(input: unknown): PlanDocument | ProjectFileRejection {
  try {
    const { underlay: _underlay, ...plan } = parsePlan(input)
    // A file can describe things that cannot be (a door wider than its wall, walls that cross):
    // take those out rather than open a plan that does not work.
    return repairPlan(plan).plan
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

  const plan = readPlan(file.success ? file.data.plan : json)
  if (typeof plan === 'string') return { ok: false, reason: plan }
  return {
    ok: true,
    project: {
      name: cleanProjectName(file.success ? (file.data.name ?? '') : ''),
      plan,
    },
  }
}

/**
 * A file name for a project: its name in lower case, with letters and digits kept (of any script)
 * and everything else turned into dashes. Accents of Latin letters are dropped.
 */
export function projectFileName(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
  return `${slug || 'project'}.moveinly.json`
}
