import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { EditorEntry } from '#/features/projects/components/EditorEntry'
import { m } from '#/paraglide/messages'

export const Route = createFileRoute('/editor')({
  head: () => ({ meta: [{ title: `${m.editor_title()} · ${m.app_name()}` }] }),
  // Projects live in the browser, so which one to open is decided there.
  component: () => (
    <ClientOnly>
      <EditorEntry />
    </ClientOnly>
  ),
})
