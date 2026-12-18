import { Link } from '@tanstack/react-router'
import { Button } from '#/components/ui/button'
import { DrawMineBar } from '#/features/guides/components/DrawMineBar'
import { GuideLayout } from '#/features/guides/components/GuideLayout'
import { SignUpInvitation } from '#/features/guides/components/SignUpInvitation'
import { useInView } from '#/features/guides/useInView'
import { PAGE_HEADING } from '../pageHead'
import { DesignWithAi } from './DesignWithAi'
import { DesignerOrTool } from './DesignerOrTool'
import { ModelPicture } from './ModelPicture'
import { Questions } from './Questions'
import { StepByStep } from './StepByStep'
import { TryStyle } from './TryStyle'
import { WhatYouDesign } from './WhatYouDesign'

const START = {
  to: '/account',
  search: { mode: 'sign-up', next: '/projects/new' },
} as const

/**
 * `/cs/navrh-interieru-online` (brief `docs/plans/2026-12-18-seo-page-navrh-interieru-online.md`).
 * Czech only, so its text stands in its components. Prerendered: nothing here may depend on the
 * session or the browser.
 */
export function InteriorDesignPage() {
  const { ref: trial, isInView: isTrialInView } = useInView<HTMLElement>()
  const { ref: invitation, isInView: isInvitationInView } =
    useInView<HTMLDivElement>()
  return (
    <GuideLayout
      bar={
        <DrawMineBar isShown={!isTrialInView && !isInvitationInView}>
          <Link {...START}>Začít návrh</Link>
        </DrawMineBar>
      }
    >
      <div className="flex flex-col gap-4">
        <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
          {PAGE_HEADING}
        </h1>
        <p className="text-lg">
          Nakreslete byt, rozmístěte nábytek ve skutečné velikosti, vyberte
          zboží, které se vejde, a&nbsp;celé to projděte ve 3D. Online
          a&nbsp;zdarma.
        </p>
        <TryStyle ref={trial} />
        <p className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span>Chcete rovnou kreslit?</span>
          <Button asChild variant="outline">
            <Link {...START}>Začít návrh</Link>
          </Button>
        </p>
      </div>
      <WhatYouDesign />
      <ModelPicture />
      <DesignWithAi />
      <StepByStep />
      <DesignerOrTool />
      <SignUpInvitation ref={invitation} heading="Navrhněte si svůj byt">
        V&nbsp;moveinly nakreslíte byt podle svých rozměrů, postavíte do něj
        nábytek ve skutečné velikosti a&nbsp;vyberete zboží, které se vejde.
        Uložený projekt máte po ruce na počítači i&nbsp;v&nbsp;telefonu.
      </SignUpInvitation>
      <Questions />
    </GuideLayout>
  )
}
