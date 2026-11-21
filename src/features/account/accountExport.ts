import type { SessionUser } from './session'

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
  now: Date,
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
  }
}
