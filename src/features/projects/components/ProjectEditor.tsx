import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { AccountUnreachableError } from '../knownProjects'
import { useOwnedStorage } from '../useOwnedStorage'
import { useStoredProject } from '../useStoredProject'
import { OpenProject } from './OpenProject'
import { ProjectMessage } from './ProjectMessage'
import { SignedOutWelcome } from './SignedOutWelcome'
import { UnreadableProject } from './UnreadableProject'

/**
 * Opens a project of the signed-in account in the editor and keeps it saved; signed out, the
 * welcome. Another account's project is not found. Browser only (it reads IndexedDB): render it
 * inside `ClientOnly`.
 */
export function ProjectEditor({ projectId }: { projectId: string }) {
  const storage = useOwnedStorage()
  const project = useStoredProject(projectId, storage)

  if (storage.state === 'signed-out') return <SignedOutWelcome />
  // "Try again" shows the wait again, not the old error.
  if (storage.state === 'pending' || project.isPending || project.isRefetching)
    return <ProjectMessage text={m.projects_loading()} />
  if (project.isError)
    return project.error instanceof AccountUnreachableError ? (
      <ProjectMessage isProblem text={m.projects_account_unreachable()}>
        <Button onClick={() => void project.refetch()}>
          {m.states_try_again()}
        </Button>
      </ProjectMessage>
    ) : (
      <ProjectMessage isProblem text={m.projects_storage_error()} />
    )
  if (!project.data)
    return (
      <ProjectMessage
        isProblem
        title={m.projects_not_found_title()}
        text={m.projects_not_found_text()}
      />
    )
  const { plan } = project.data
  if (!plan) return <UnreadableProject project={project.data} />
  return (
    <OpenProject
      key={projectId}
      project={{ ...project.data, plan }}
      user={storage.user}
      repository={storage.repository}
    />
  )
}
