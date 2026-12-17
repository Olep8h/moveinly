import { PAGE_HEADING } from '../pageHead'
import { TRIAL_ID } from '../trySize'
import { useInView } from '#/features/guides/useInView'
import { DrawMineBar } from '#/features/guides/components/DrawMineBar'
import { GuideLayout } from '#/features/guides/components/GuideLayout'
import { HowToDraw } from './HowToDraw'
import { LayoutNames } from './LayoutNames'
import { PanelExample } from './PanelExample'
import { Questions } from './Questions'
import { SignUpInvitation } from '#/features/guides/components/SignUpInvitation'
import { TrySize } from './TrySize'
import { TwoRoomExample } from './TwoRoomExample'
import { WaysToStart } from './WaysToStart'
import { WhatNext } from './WhatNext'

/**
 * `/cs/pudorys-bytu-online` (owner, 2026-12-17; brief
 * `docs/plans/2026-12-17-seo-page-pudorys-bytu-online.md`). Czech only, so its text stands in its
 * components, not in the messages. Prerendered: nothing here may depend on the session or the
 * browser.
 */
export function FloorPlanPage() {
  const { ref: trial, isInView: isTrialInView } = useInView<HTMLElement>()
  const { ref: invitation, isInView: isInvitationInView } =
    useInView<HTMLDivElement>()
  return (
    <GuideLayout
      bar={
        <DrawMineBar isShown={!isTrialInView && !isInvitationInView}>
          <a href={`#${TRIAL_ID}`}>Nakreslit svůj byt</a>
        </DrawMineBar>
      }
    >
      <div className="flex flex-col gap-4">
        <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
          {PAGE_HEADING}
        </h1>
        <p className="text-lg">
          Půdorys nakreslíte přímo v&nbsp;prohlížeči, v&nbsp;centimetrech
          a&nbsp;zdarma.
        </p>
        <TrySize ref={trial} />
      </div>
      <WaysToStart />
      <LayoutNames />
      <TwoRoomExample />
      <PanelExample />
      <HowToDraw />
      <WhatNext />
      <SignUpInvitation ref={invitation} heading="Nakreslete si svůj byt">
        Stačí plocha ze smlouvy. Zbytek doplníte, až budete mít klíče
        a&nbsp;metr.
      </SignUpInvitation>
      <Questions />
    </GuideLayout>
  )
}
