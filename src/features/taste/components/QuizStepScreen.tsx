import { useState } from 'react'
import { ASKED_MATERIALS, PALETTE_IDS } from '#/domain'
import { m } from '#/paraglide/messages'
import { currentStep, isLastStep, picksOf } from '../quizRun'
import { stepHint, stepLabel, tooManyText } from '../stepTexts'
import { useRoundFromItsStart } from '../useRoundFromItsStart'
import { MaterialTile } from './MaterialTile'
import { PaletteBoard } from './PaletteBoard'
import { QuizActions } from './QuizActions'
import { QuizPhoto } from './QuizPhoto'
import { QuizPhotoDialog } from './QuizPhotoDialog'
import type { QuizRunState } from '../quizRun'

/**
 * One screen of the quiz: the four photos of a round (two by two at every width; on a phone they
 * are square and a magnifier shows each whole), two photos side by side, the colours or the
 * materials; and the way on, back, or past it with nothing picked.
 */
export function QuizStepScreen(props: {
  run: QuizRunState
  refusedPick: boolean
  isSaving: boolean
  onToggle: (id: string) => void
  onBack: () => void
  onNext: () => void
  onNone: () => void
}) {
  const { run } = props
  // The photo shown larger, if any (`QuizPhotoDialog`), and the magnifier that showed it.
  const [zoom, setZoom] = useState<{ id: string; from: HTMLElement } | null>(
    null,
  )
  const startRef = useRoundFromItsStart(run.step)
  const step = currentStep(run)
  const picks = picksOf(run)
  const label = stepLabel(step)
  const photoIds =
    step.kind === 'round'
      ? run.order[step.round]
      : step.kind === 'duel'
        ? step.photoIds
        : []
  return (
    <div ref={startRef} className="flex scroll-mt-4 flex-col gap-5">
      {/* One region for the whole quiz, so that each new step is read out. */}
      <p role="status" className="sr-only">
        {label}
      </p>
      <fieldset
        key={run.step}
        className="motion-safe:animate-in motion-safe:motion-enter motion-safe:fade-in flex flex-col gap-4"
      >
        <legend className="mb-1 flex flex-col gap-1">
          <span className="text-muted-foreground text-sm">{label}</span>
          <span className="text-base font-medium">{stepHint(step)}</span>
        </legend>
        {photoIds.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {photoIds.map((photoId) => (
              <QuizPhoto
                key={photoId}
                photoId={photoId}
                isPicked={picks.includes(photoId)}
                isOneOf={step.kind === 'duel'}
                onToggle={() => props.onToggle(photoId)}
                onZoom={(from) => setZoom({ id: photoId, from })}
              />
            ))}
          </div>
        )}
        {step.kind === 'palettes' && (
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
            {PALETTE_IDS.map((palette) => (
              <PaletteBoard
                key={palette}
                palette={palette}
                isPicked={picks.includes(palette)}
                onToggle={() => props.onToggle(palette)}
              />
            ))}
          </div>
        )}
        {step.kind === 'materials' && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {ASKED_MATERIALS.map((material) => (
              <MaterialTile
                key={material}
                material={material}
                isPicked={picks.includes(material)}
                onToggle={() => props.onToggle(material)}
              />
            ))}
          </div>
        )}
      </fieldset>
      <QuizPhotoDialog
        photoId={zoom?.id ?? null}
        isPicked={zoom !== null && picks.includes(zoom.id)}
        isOneOf={step.kind === 'duel'}
        onToggle={() => {
          if (zoom !== null) props.onToggle(zoom.id)
        }}
        returnFocusTo={zoom?.from ?? null}
        onClose={() => setZoom(null)}
      />
      <p aria-live="polite" className="text-muted-foreground min-h-5 text-sm">
        {props.refusedPick ? tooManyText(step) : ''}
      </p>
      <QuizActions
        canGoBack={run.step > 0}
        hasPick={picks.length > 0}
        isLast={isLastStep(run)}
        isSaving={props.isSaving}
        noneLabel={
          step.kind === 'round'
            ? m.style_none()
            : step.kind === 'duel'
              ? null
              : m.style_no_preference()
        }
        onBack={props.onBack}
        onNone={props.onNone}
        onNext={props.onNext}
      />
    </div>
  )
}
