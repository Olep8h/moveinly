import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { EditorEntry } from '#/features/projects/components/EditorEntry'
import { EditorSkeleton } from '#/features/projects/components/EditorSkeleton'
import { PageLoading } from '#/features/projects/components/PageLoading'
import { m } from '#/paraglide/messages'

export const Route = createFileRoute('/editor')({
  head: () => ({ meta: [{ title: `${m.editor_title()} · ${m.app_name()}` }] }),
  // Projects live in the browser, so which one to open is decided there.
  component: () => (
    <ClientOnly
      fallback={
        <PageLoading>
          <EditorSkeleton />
        </PageLoading>
      }
    >
      <EditorEntry />
    </ClientOnly>
  ),
})
