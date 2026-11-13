import { createFileRoute } from '@tanstack/react-router'
import { EditorScreen } from '#/features/editor/EditorScreen'
import { m } from '#/paraglide/messages'

export const Route = createFileRoute('/editor')({
  head: () => ({ meta: [{ title: `${m.editor_title()} · ${m.app_name()}` }] }),
  component: EditorScreen,
})
