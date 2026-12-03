import { m } from '#/paraglide/messages'
import { CatalogueMotion } from '../CatalogueMotion'
import { useCatalogPage } from '../useCatalogPage'
import { CatalogHeader } from './CatalogHeader'
import { CatalogHeading } from './CatalogHeading'
import { CatalogResults } from './CatalogResults'
import { CatalogSidebar } from './CatalogSidebar'
import { ChooseProjectDialog } from './ChooseProjectDialog'
import { FiltersSheet } from './FiltersSheet'
import { ProductSheet } from './ProductSheet'
import { QuizNote } from './QuizNote'
import { SignInInvite } from './SignInInvite'
import { SessionUnknown } from '#/features/account/components/SessionUnknown'
import type { CatalogSearch } from '../catalogSearch'

/**
 * The page `/catalog` (mockup B): on the left the kinds by room and the filters, always open (a
 * sheet under 1024 px); on the right the kind, the sorts and the products as rows. A row opens
 * the product's sheet. Signed in only; signed out it invites to sign in and come back. Browser
 * only (session, the browser's projects).
 */
export function CatalogScreen(props: { search: CatalogSearch }) {
  const page = useCatalogPage(props.search)
  return (
    <CatalogueMotion>
      <div className="bg-background min-h-dvh">
        <CatalogHeader />
        <main className="mx-auto max-w-7xl gap-8 px-4 pt-6 pb-12 sm:px-6 lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
          <aside
            aria-label={m.catalog_kinds_and_filters()}
            className="hidden lg:block"
          >
            <div className="sticky top-4 max-h-[calc(100dvh-2rem)] overflow-y-auto pr-2 pb-4">
              <CatalogSidebar page={page} />
            </div>
          </aside>
          <div className="flex min-w-0 flex-col gap-4">
            <FiltersSheet page={page} />
            <CatalogHeading page={page} />
            {page.view === 'signed-out' ? (
              <SignInInvite next={page.here} text={m.catalog_sign_in_text()} />
            ) : page.view === 'session-unknown' ? (
              <SessionUnknown
                align="center"
                className="bg-card rounded-xl border px-6 py-8"
              />
            ) : (
              <>
                {page.isSignedIn &&
                  page.offersQuiz &&
                  page.view !== 'loading' && <QuizNote next={page.here} />}
                <CatalogResults page={page} />
              </>
            )}
          </div>
        </main>
        <ProductSheet page={page} />
        <ChooseProjectDialog card={page.placing} onClose={page.closePlacing} />
      </div>
    </CatalogueMotion>
  )
}
