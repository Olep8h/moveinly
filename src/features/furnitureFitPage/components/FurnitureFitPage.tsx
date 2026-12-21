import { Link } from '@tanstack/react-router'
import { DrawMineBar } from '#/features/guides/components/DrawMineBar'
import { GuideLayout } from '#/features/guides/components/GuideLayout'
import { SignUpInvitation } from '#/features/guides/components/SignUpInvitation'
import { useInView } from '#/features/guides/useInView'
import { PAGE_HEADING } from '../pageHead'
import { Distances } from './Distances'
import { HowToMeasure } from './HowToMeasure'
import { LargestPieces } from './LargestPieces'
import { Questions } from './Questions'
import { ThroughTheDoor } from './ThroughTheDoor'
import { TrySofa } from './TrySofa'
import { TypicalSizes } from './TypicalSizes'
import { WorkedExamples } from './WorkedExamples'

/**
 * `/cs/vejde-se-nabytek` (brief `docs/plans/2026-12-17-seo-page-vejde-se-nabytek.md`, the version
 * without the shops' feeds). Czech only, so its text stands in its components. Prerendered: nothing
 * here may depend on the session or the browser.
 */
export function FurnitureFitPage() {
  const { ref: trial, isInView: isTrialInView } = useInView<HTMLElement>()
  const { ref: invitation, isInView: isInvitationInView } =
    useInView<HTMLDivElement>()
  return (
    <GuideLayout
      bar={
        <DrawMineBar isShown={!isTrialInView && !isInvitationInView}>
          <Link
            to="/account"
            search={{ mode: 'sign-up', next: '/projects/new' }}
          >
            Nakreslit svůj byt
          </Link>
        </DrawMineBar>
      }
    >
      <div className="flex flex-col gap-4">
        <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
          {PAGE_HEADING}
        </h1>
        <p className="text-lg">
          Kus nábytku se do místnosti vejde, když se tam vejde
          i&nbsp;s&nbsp;místem kolem sebe.
        </p>
        <TrySofa ref={trial} />
      </div>
      <Distances />
      <LargestPieces />
      <TypicalSizes />
      <WorkedExamples />
      <HowToMeasure />
      <ThroughTheDoor />
      <SignUpInvitation ref={invitation} heading="Ověřte si to na svém bytě">
        V&nbsp;moveinly nakreslíte místnosti podle svých rozměrů
        a&nbsp;postavíte do nich nábytek ve skutečné velikosti. Když se kus
        nevejde nebo blokuje dveře, hned to uvidíte. V&nbsp;katalogu pak najdete
        výrobky z&nbsp;e-shopů, které se na to místo vejdou.
      </SignUpInvitation>
      <Questions />
    </GuideLayout>
  )
}
