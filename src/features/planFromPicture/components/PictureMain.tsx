import { useEffect, useRef } from 'react'
import { stepNumberOf } from '../flow'
import { TemplateCard } from '#/features/projectStart/components/TemplateCard'
import { TemplateStep } from '#/features/projectStart/components/TemplateStep'
import { usePictureFlow } from '../usePictureFlow'
import { usePictureScreen } from '../usePictureScreen'
import { usePictureTitle } from '../usePictureTitle'
import { FailureStep } from './FailureStep'
import { PdfPagesStep } from './PdfPagesStep'
import { PictureSteps } from './PictureSteps'
import { PlanCard } from './PlanCard'
import { PrepareStep } from './PrepareStep'
import { ReadingStep } from './ReadingStep'
import { ResultStep } from './ResultStep'
import { StartChoice } from './StartChoice'
import type { TemplateSearch } from '#/features/projectStart/templateSearch'
import type { ReadyStorage } from '#/features/projects/ownedStorage'

/**
 * The guided page itself: the ways to start, or the size form; once a picture is chosen, the four
 * named steps on top and one step below. The editor opens only
 * after "Use this draft" (or a way to draw by hand).
 */
export function PictureMain(props: {
  storage: ReadyStorage
  into?: string
  draft?: string
  isSizeOpen: boolean
  size: TemplateSearch
}) {
  const flow = usePictureFlow({
    ownerId: props.storage.user.id,
    into: props.into,
    resume: props.draft,
  })
  const screen = usePictureScreen(props.storage, flow, props.size)
  const { state } = flow
  const step = stepNumberOf(state)
  const isChoosing = state.step === 'choose' || state.step === 'opening'
  const isSizeOpen = isChoosing && props.isSizeOpen
  usePictureTitle(isSizeOpen ? 'size' : step)
  // The first step is where the page opens: its heading is not focused; every later one is.
  const hasMoved = useRef(false)
  useEffect(() => {
    hasMoved.current = true
  }, [])
  const focus = hasMoved.current

  return (
    <main className="flex flex-1 flex-col gap-6 pt-2 pb-16">
      {!isChoosing && <PictureSteps current={step} />}
      {isSizeOpen && (
        <TemplateStep
          focus={focus}
          into={flow.into}
          template={screen.template}
        />
      )}
      {isChoosing && !isSizeOpen && (
        <StartChoice
          focus={focus}
          projectName={flow.projectName}
          onProjectName={flow.setProjectName}
          hasTarget={flow.into !== null}
          sizeCard={<TemplateCard into={flow.into} />}
          planCard={
            screen.isOn ? (
              <PlanCard
                card={screen.card}
                isOpening={state.step === 'opening'}
                error={state.step === 'choose' ? state.error : null}
                onFile={(file) => void flow.chooseFile(file)}
              />
            ) : null
          }
          draw={screen.draw}
        />
      )}
      {state.step === 'pages' && (
        <PdfPagesStep
          focus={focus}
          pdf={state.pdf}
          page={state.page}
          document={flow.pdfDocument()}
          isDrawing={flow.isBusy}
          onPick={flow.pickPage}
          onContinue={flow.continueWithPage}
          onOtherFile={flow.restart}
        />
      )}
      {state.step === 'prepare' && (
        <PrepareStep
          focus={focus}
          state={state}
          attemptsLeft={screen.attemptsLeft}
          isSending={flow.isBusy}
          onTurn={flow.turn}
          onToggleCrop={flow.toggleCrop}
          onCrop={flow.setCrop}
          onResetCrop={flow.resetCrop}
          onSend={() => void flow.send()}
          onOtherFile={flow.restart}
          onOtherPage={flow.backToPages}
        />
      )}
      {(state.step === 'sending' ||
        state.step === 'reading' ||
        state.step === 'resuming') && (
        <ReadingStep
          focus={focus}
          stage={
            state.step === 'reading'
              ? { stage: 'reading', ...state.progress }
              : { stage: 'sending' }
          }
          sheet={state.step === 'resuming' ? null : state.sheet}
          elapsedMs={flow.reading.elapsedMs}
          isOffline={flow.reading.isOffline}
          onRetryNow={flow.reading.retryNow}
          onCancel={flow.cancelSend}
          onStop={flow.stop}
        />
      )}
      {state.step === 'result' && (
        <ResultStep
          focus={focus}
          state={state}
          use={screen.use}
          onScale={flow.calibrated}
          onTurnDoor={flow.turnDoor}
          onUse={(plan, mmPerPixel) =>
            void screen.use.put(state.sheet, mmPerPixel, plan)
          }
          onDrawMyself={(scale) =>
            scale === null
              ? void screen.draw.open()
              : void screen.use.put(state.sheet, scale, null)
          }
          onTryAgain={() => void flow.tryAgain()}
          onOtherPicture={flow.restart}
        />
      )}
      {(state.step === 'refused' ||
        state.step === 'failed' ||
        state.step === 'session' ||
        state.step === 'gone') && (
        <FailureStep
          focus={focus}
          failure={
            state.step === 'refused'
              ? { kind: 'refused', reason: state.reason }
              : state.step === 'failed'
                ? { kind: 'failed', ...state }
                : state.step === 'session'
                  ? { kind: 'session', reason: state.reason, id: state.id }
                  : { kind: 'gone' }
          }
          canTryAgain={screen.canTryAgain}
          onTryAgain={() => void flow.tryAgain()}
          onDrawMyself={() => void screen.draw.open()}
        />
      )}
    </main>
  )
}
