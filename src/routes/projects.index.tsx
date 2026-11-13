import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { ProjectsScreen } from '#/features/projects/components/ProjectsScreen'
import { PageLoading } from '#/features/projects/components/PageLoading'
import { m } from '#/paraglide/messages'

export const Route = createFileRoute('/projects/')({
  head: () => ({
    meta: [{ title: `${m.projects_title()} · ${m.app_name()}` }],
  }),
  // Projects live in the browser (IndexedDB): there is nothing to render on the server.
  component: () => (
    <ClientOnly fallback={<PageLoading />}>
      <ProjectsScreen />
    </ClientOnly>
  ),
})
