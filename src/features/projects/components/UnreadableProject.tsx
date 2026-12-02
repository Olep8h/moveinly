import { Download } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { browserStorage } from '../browserStorage'
import { downloadRawProject } from '../download'
import { ProjectMessage } from './ProjectMessage'
import type { StoredProject } from '../repository'

/** A project whose stored plan cannot be read: says why, and lets the user take the data out. */
export function UnreadableProject({ project }: { project: StoredProject }) {
  const { repository } = browserStorage()
  const isDamaged = project.problem === 'damaged'
  return (
    <ProjectMessage
      title={project.name}
      text={
        isDamaged ? m.projects_problem_damaged() : m.projects_problem_newer()
      }
    >
      {isDamaged && (
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            void repository.getRaw(project.id).then((raw) => {
              if (raw) downloadRawProject(raw.name, raw.plan)
            })
          }
        >
          <Download />
          {m.projects_download_raw()}
        </Button>
      )}
    </ProjectMessage>
  )
}
