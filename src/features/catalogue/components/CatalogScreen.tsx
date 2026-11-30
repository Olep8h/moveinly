import { useId } from 'react'
import { m } from '#/paraglide/messages'
import { CatalogueMotion } from '../CatalogueMotion'
import { useCatalogPage } from '../useCatalogPage'
import { CatalogFilters } from './CatalogFilters'
import { CatalogHeader } from './CatalogHeader'
import { CatalogResults } from './CatalogResults'
import { ChooseProjectDialog } from './ChooseProjectDialog'
import { KindTiles } from './KindTiles'
import { QuizNote } from './QuizNote'
import { SignInInvite } from './SignInInvite'
import type { CatalogSearch } from '../catalogSearch'

/**
 * The page `/catalog` (mockup C): the kind first ("What are you furnishing?"), then the sort and
 * filters, then the products with their sizes and "Put on a plan". Signed in only; signed out it
 * invites to sign in and come back. Browser only (session, the browser's projects).
 */
export function CatalogScreen(props: { search: CatalogSearch }) {
  const page = useCatalogPage(props.search)
  const headingId = useId()
  return (
    <CatalogueMotion>
      <div className="bg-background min-h-dvh">
        <CatalogHeader
          market={page.market}
          onChooseMarket={page.isSignedIn ? page.chooseMarket : null}
        />
        <main className="mx-auto flex max-w-7xl flex-col gap-6 px-6 pt-8 pb-12">
          <h1 id={headingId} className="text-3xl font-semibold tracking-tight">
            {m.catalog_heading()}
          </h1>
          <KindTiles
            headingId={headingId}
            kind={page.kind}
            onChoose={page.chooseKind}
            showAll={page.showAllKinds}
            onToggleAll={page.toggleAllKinds}
          />
          {page.view === 'signed-out' ? (
            <SignInInvite next={page.here} text={m.catalog_sign_in_text()} />
          ) : (
            <>
              {page.isSignedIn &&
                !page.hasProfile &&
                page.view !== 'loading' && <QuizNote next={page.here} />}
              <CatalogFilters page={page} />
              <CatalogResults page={page} />
            </>
          )}
        </main>
        <ChooseProjectDialog card={page.placing} onClose={page.closePlacing} />
      </div>
    </CatalogueMotion>
  )
}
