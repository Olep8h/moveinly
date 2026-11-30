import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { safeNextPath } from '#/features/account/nextPath'
import { PageLoading } from '#/features/projects/components/PageLoading'
import { StyleScreen } from '#/features/taste/components/StyleScreen'
import { m } from '#/paraglide/messages'

export const Route = createFileRoute('/style')({
  // `next`: where "continue" goes after the quiz (a path of this app, e.g. back to the catalogue;
  // anything else is ignored). Always set, even to undefined: the root route passes the raw search on.
  validateSearch: (search: Record<string, unknown>): { next?: string } => ({
    next: safeNextPath(search.next) ?? undefined,
  }),
  head: () => ({
    meta: [{ title: `${m.style_title()} · ${m.app_name()}` }],
  }),
  component: StylePage,
})

function StylePage() {
  const { next } = Route.useSearch()
  // The quiz is for a signed-in account: who that is, the browser's session knows.
  return (
    <ClientOnly fallback={<PageLoading />}>
      <StyleScreen next={safeNextPath(next)} />
    </ClientOnly>
  )
}
