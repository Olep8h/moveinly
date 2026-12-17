import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { PageLoading } from '#/features/projects/components/PageLoading'
import { PictureScreen } from '#/features/planFromPicture/components/PictureScreen'
import { pictureSearchOf } from '#/features/planFromPicture/pictureSearch'
import { m } from '#/paraglide/messages'

export const Route = createFileRoute('/projects/new')({
  head: () => ({
    meta: [{ title: `${m.picture_entry_title()} · ${m.app_name()}` }],
  }),
  validateSearch: pictureSearchOf,
  component: NewProjectPage,
})

function NewProjectPage() {
  const search = Route.useSearch()
  // Projects and kept pictures live in the browser: nothing to render on the server.
  return (
    <ClientOnly fallback={<PageLoading />}>
      <PictureScreen
        into={search.into}
        draft={search.draft}
        isSizeOpen={search.start === 'size'}
        size={search}
      />
    </ClientOnly>
  )
}
