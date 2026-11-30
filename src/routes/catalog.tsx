import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { CatalogScreen } from '#/features/catalogue/components/CatalogScreen'
import { catalogSearchSchema } from '#/features/catalogue/catalogSearch'
import { PageLoading } from '#/features/projects/components/PageLoading'
import { m } from '#/paraglide/messages'
import type { CatalogSearch } from '#/features/catalogue/catalogSearch'

export const Route = createFileRoute('/catalog')({
  // Kind, sort and filters live in the address. A value edited by hand falls back to its
  // default, never an error page; every key is set (also to undefined), because the root route
  // passes the raw search on.
  validateSearch: (search: Record<string, unknown>): CatalogSearch =>
    catalogSearchSchema.parse(search),
  head: () => ({
    meta: [{ title: `${m.catalog_title()} · ${m.app_name()}` }],
  }),
  // Not prerendered: what it shows depends on who is signed in, which only the browser knows.
  component: CatalogPage,
})

function CatalogPage() {
  const search = Route.useSearch()
  return (
    <ClientOnly fallback={<PageLoading />}>
      <CatalogScreen search={search} />
    </ClientOnly>
  )
}
