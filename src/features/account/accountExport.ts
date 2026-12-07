import type { SessionUser } from './session'
import type { GettingStartedFlags } from '#/features/projects/gettingStartedRemote'
import type { StoredTaste } from '#/server/taste/store'

/** A project as the export file needs it. */
interface ExportedProject {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  plan: unknown
}

/** Everything an account holds, as the file a user downloads: readable, with dates as text. */
export function accountExportOf(
  user: Pick<SessionUser, 'email' | 'name'>,
  projects: ReadonlyArray<ExportedProject>,
  taste: StoredTaste | null,
  catalogueMarket: 'cz' | 'sk' | null,
  gettingStarted: GettingStartedFlags | null,
  now: Date,
  /** The request for "Plan from a picture" and its attempts (`/api/ai-access?export=1`). */
  aiAccess: unknown = null,
) {
  return {
    format: 'moveinly-account-export',
    exportedAt: now.toISOString(),
    account: { email: user.email, name: user.name },
    projects: projects.map((project) => ({
      id: project.id,
      name: project.name,
      createdAt: new Date(project.createdAt).toISOString(),
      updatedAt: new Date(project.updatedAt).toISOString(),
      plan: project.plan,
    })),
    tasteProfile: taste
      ? {
          answers: taste.answers,
          profile: taste.profile,
          updatedAt: new Date(taste.updatedAt).toISOString(),
        }
      : null,
    catalogueMarket,
    gettingStarted,
    aiAccess,
  }
}
