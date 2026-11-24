import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { PageLoading } from '#/features/projects/components/PageLoading'
import { StyleScreen } from '#/features/taste/components/StyleScreen'
import { m } from '#/paraglide/messages'

export const Route = createFileRoute('/style')({
  head: () => ({
    meta: [{ title: `${m.style_title()} · ${m.app_name()}` }],
  }),
  // The quiz is for a signed-in account: who that is, the browser's session knows.
  component: () => (
    <ClientOnly fallback={<PageLoading />}>
      <StyleScreen />
    </ClientOnly>
  ),
})
