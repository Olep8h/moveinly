import { m } from '#/paraglide/messages'
import { useStoredProject } from '../useStoredProject'
import { OpenProject } from './OpenProject'
import { ProjectMessage } from './ProjectMessage'
import { UnreadableProject } from './UnreadableProject'

/**
 * Opens a project from this browser in the editor and keeps it saved.
 * Browser only (it reads IndexedDB): render it inside `ClientOnly`.
 */
export function ProjectEditor({ projectId }: { projectId: string }) {
  const project = useStoredProject(projectId)

  if (project.isPending) return <ProjectMessage text={m.projects_loading()} />
  if (project.isError)
    return <ProjectMessage isProblem text={m.projects_storage_error()} />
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
  return <OpenProject key={projectId} project={{ ...project.data, plan }} />
}
