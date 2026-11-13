import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { ProjectEditor } from '#/features/projects/components/ProjectEditor'
import { PageLoading } from '#/features/projects/components/PageLoading'
import { m } from '#/paraglide/messages'

export const Route = createFileRoute('/projects/$projectId')({
  head: () => ({ meta: [{ title: `${m.editor_title()} · ${m.app_name()}` }] }),
  component: ProjectPage,
})

function ProjectPage() {
  const { projectId } = Route.useParams()
  return (
    <ClientOnly fallback={<PageLoading />}>
      <ProjectEditor projectId={projectId} />
    </ClientOnly>
  )
}
